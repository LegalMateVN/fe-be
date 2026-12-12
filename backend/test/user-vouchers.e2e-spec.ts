import { BadRequestException, ConflictException } from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { AuditLog } from 'src/modules/audit-log/entities/audit-log.entity';
import { AuditAction } from 'src/modules/audit-log/enums/audit-log.enums';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { NotificationType } from 'src/modules/notification/enums/notification-type.enum';
import { UserVoucher } from 'src/modules/promotion/entities/user-voucher.entity';
import { VoucherCampaign } from 'src/modules/promotion/entities/voucher-campaign.entity';
import {
  VoucherCampaignStatus,
  VoucherDiscountType,
} from 'src/modules/promotion/enums/promotion.enums';
import {
  UserVoucherSource,
  UserVoucherStatus,
  VoucherAudience,
} from 'src/modules/promotion/enums/user-voucher.enums';
import { PromotionModule } from 'src/modules/promotion/promotion.module';
import { UserVoucherService } from 'src/modules/promotion/user-voucher.service';
import { User } from 'src/modules/user/entities/user.entity';
import { DataSource, In } from 'typeorm';
import { ConsultationFixtures, PRICE } from './consultation-fixtures';

const DAY_MS = 86_400_000;

// Vouchers in clients' hands (accountant-voucher.md § B4 step 3, V2)
// against the real database: typing a code in, the admin handing one out
// to an audience (bell + audit log), one per client per campaign, and
// expiry once the campaign is over.
//
// The audiences "all clients" and "never hired" reach every account in the
// local database, so the hand-outs here use "registered since" (just
// before this run's accounts were made) and pasted e-mails instead.
//
//   npm run test:e2e -- user-vouchers
describe('User vouchers (database)', () => {
  const fixtures = new ConsultationFixtures('user-voucher-test', [
    PromotionModule,
  ]);
  let dataSource: DataSource;
  let vouchers: UserVoucherService;
  let booking: ConsultationBookingService;
  let admin: User;
  let since: Date;
  const campaignIds: number[] = [];

  beforeAll(async () => {
    await fixtures.init();
    ({ dataSource } = fixtures);
    vouchers = fixtures.moduleRef.get(UserVoucherService);
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    // Users.created_At is a timestamp without time zone: leave a margin.
    since = new Date(Date.now() - 60_000);
    admin = await fixtures.createUser(Role.ADMIN);
  });

  afterAll(async () => {
    // The vouchers go with their campaigns (CASCADE).
    await dataSource.manager.delete(VoucherCampaign, { id: In(campaignIds) });
    await fixtures.cleanUp();
  });

  const campaign = async (
    overrides: Partial<VoucherCampaign> = {},
  ): Promise<VoucherCampaign> => {
    const now = Date.now();
    const saved = await dataSource.manager.save(VoucherCampaign, {
      name: 'Giảm 50.000đ (kiểm thử)',
      code: `UVT${now.toString(36).toUpperCase()}${campaignIds.length}`,
      discountType: VoucherDiscountType.FIXED,
      discountValue: 50_000,
      quota: 10,
      budget: 500_000,
      startsAt: new Date(now - DAY_MS),
      endsAt: new Date(now + DAY_MS),
      status: VoucherCampaignStatus.ACTIVE,
      createdById: admin.id,
      ...overrides,
    });
    campaignIds.push(saved.id);
    return saved;
  };

  const client = () => fixtures.createUser(Role.USER);

  // A client with a consultation on its way: they "have hired".
  const hiredClient = async () => {
    const lawyer = await fixtures.createLawyer();
    const user = await fixtures.createUser(Role.USER, PRICE);
    await booking.bookScheduled(user.id, {
      serviceId: lawyer.service.id,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn về hợp đồng thuê nhà.',
    });
    return user;
  };

  const heldBy = (campaignId: number) =>
    dataSource.manager.find(UserVoucher, {
      where: { campaignId },
      order: { userId: 'ASC' },
    });

  const message = async (promise: Promise<unknown>) => {
    try {
      await promise;
    } catch (error) {
      return (error as Error).message;
    }
    throw new Error('expected the call to fail');
  };

  describe('typing a code in', () => {
    it('adds the running campaign’s voucher, whatever the case', async () => {
      const running = await campaign();
      const user = await client();

      const added = await vouchers.claim(
        user.id,
        ` ${running.code!.toLowerCase()} `,
      );

      expect(added).toMatchObject({
        campaignId: running.id,
        status: UserVoucherStatus.AVAILABLE,
        source: UserVoucherSource.CODE,
        discountValue: 50_000,
      });
      const { items } = await vouchers.findMine(user.id, {
        page: 1,
        limit: 10,
      } as never);
      expect(items.map((item) => item.id)).toEqual([added.id]);
    });

    it('gives each client one voucher per campaign', async () => {
      const running = await campaign();
      const user = await client();
      await vouchers.claim(user.id, running.code!);

      await expect(vouchers.claim(user.id, running.code!)).rejects.toThrow(
        ConflictException,
      );
      expect(await heldBy(running.id)).toHaveLength(1);
    });

    it('answers a draft’s code like one that does not exist', async () => {
      const draft = await campaign({ status: VoucherCampaignStatus.DRAFT });
      const user = await client();

      expect(await message(vouchers.claim(user.id, draft.code!))).toBe(
        'Mã voucher không đúng',
      );
      expect(await message(vouchers.claim(user.id, 'NOPE1234'))).toBe(
        'Mã voucher không đúng',
      );
    });

    it('says when the campaign is over', async () => {
      const ended = await campaign({ status: VoucherCampaignStatus.ENDED });
      const outOfTime = await campaign({
        endsAt: new Date(Date.now() - 1000),
        startsAt: new Date(Date.now() - DAY_MS),
      });
      const user = await client();

      for (const over of [ended, outOfTime]) {
        await expect(vouchers.claim(user.id, over.code!)).rejects.toThrow(
          BadRequestException,
        );
      }
      expect(await message(vouchers.claim(user.id, ended.code!))).toBe(
        'Chương trình của mã voucher này đã kết thúc',
      );
    });

    it('keeps a first-booking voucher from a client who already hired', async () => {
      const firstOnly = await campaign({ firstBookingOnly: true });
      const user = await hiredClient();

      expect(await message(vouchers.claim(user.id, firstOnly.code!))).toBe(
        'Voucher này chỉ dành cho khách chưa từng thuê luật sư',
      );
    });
  });

  describe('the admin handing vouchers out', () => {
    it('gives the pasted clients one each, with a bell and an audit line', async () => {
      const handout = await campaign({ code: null });
      const [first, second] = [await client(), await client()];
      const lawyer = await fixtures.createLawyer();

      const result = await vouchers.grant(admin.id, handout.id, {
        audience: VoucherAudience.EMAILS,
        emails: [
          first.email.toUpperCase(),
          second.email,
          second.email,
          lawyer.user.email,
          'ghost-user-voucher-test@example.com',
        ],
      });

      expect(result).toEqual({
        granted: 2,
        alreadyHad: 0,
        skipped: 0,
        notFound: [
          lawyer.user.email.toLowerCase(),
          'ghost-user-voucher-test@example.com',
        ],
      });
      const held = await heldBy(handout.id);
      expect(held.map((voucher) => voucher.userId)).toEqual(
        [first.id, second.id].sort((a, b) => a - b),
      );
      expect(held.every((v) => v.source === UserVoucherSource.GRANTED)).toBe(
        true,
      );
      const bells = await dataSource.manager.findBy(Notification, {
        userId: In([first.id, second.id]),
        type: NotificationType.VOUCHER_GRANTED,
      });
      expect(bells).toHaveLength(2);
      expect(bells[0].data).toMatchObject({
        campaignId: handout.id,
        name: handout.name,
        discountType: VoucherDiscountType.FIXED,
        discountValue: 50_000,
      });
      const audit = await dataSource.manager.findOneByOrFail(AuditLog, {
        action: AuditAction.VOUCHER_CAMPAIGN_GRANTED,
        targetId: handout.id,
      });
      expect(audit.actorId).toBe(admin.id);
      expect(audit.data).toMatchObject({
        audience: VoucherAudience.EMAILS,
        granted: 2,
        notFound: 2,
      });

      // Again: nobody gets a second one, and no second bell.
      const again = await vouchers.grant(admin.id, handout.id, {
        audience: VoucherAudience.EMAILS,
        emails: [first.email, second.email],
      });
      expect(again).toMatchObject({ granted: 0, alreadyHad: 2 });
      expect(
        await dataSource.manager.countBy(Notification, {
          userId: In([first.id, second.id]),
          type: NotificationType.VOUCHER_GRANTED,
        }),
      ).toBe(2);
    });

    it('reaches clients registered since a date, never staff or locked accounts', async () => {
      const handout = await campaign({ code: null });
      const user = await client();
      const locked = await client();
      await dataSource.manager.update(User, locked.id, { isActive: false });
      const staff = await fixtures.createUser(Role.ADMIN);

      const result = await vouchers.grant(admin.id, handout.id, {
        audience: VoucherAudience.REGISTERED_SINCE,
        registeredSince: since,
      });

      const holders = (await heldBy(handout.id)).map((v) => v.userId);
      expect(holders).toContain(user.id);
      expect(holders).not.toContain(locked.id);
      expect(holders).not.toContain(staff.id);
      expect(holders).not.toContain(admin.id);
      expect(result.granted).toBe(holders.length);
    });

    it('leaves out clients who hired when the campaign is for a first booking', async () => {
      const firstOnly = await campaign({ code: null, firstBookingOnly: true });
      const fresh = await client();
      const hired = await hiredClient();

      const result = await vouchers.grant(admin.id, firstOnly.id, {
        audience: VoucherAudience.EMAILS,
        emails: [fresh.email, hired.email],
      });

      expect(result).toEqual({
        granted: 1,
        alreadyHad: 0,
        skipped: 1,
        notFound: [],
      });
      expect((await heldBy(firstOnly.id)).map((v) => v.userId)).toEqual([
        fresh.id,
      ]);
    });

    it('only hands out a running campaign', async () => {
      const user = await client();
      for (const status of [
        VoucherCampaignStatus.DRAFT,
        VoucherCampaignStatus.PENDING_APPROVAL,
        VoucherCampaignStatus.ENDED,
      ]) {
        const notRunning = await campaign({ code: null, status });
        expect(
          await message(
            vouchers.grant(admin.id, notRunning.id, {
              audience: VoucherAudience.EMAILS,
              emails: [user.email],
            }),
          ),
        ).toBe('Chiến dịch không đang chạy');
      }
      expect(
        await dataSource.manager.countBy(UserVoucher, { userId: user.id }),
      ).toBe(0);
    });

    it('lists who holds the campaign’s voucher', async () => {
      const handout = await campaign({ code: null });
      const user = await client();
      await vouchers.grant(admin.id, handout.id, {
        audience: VoucherAudience.EMAILS,
        emails: [user.email],
      });

      const { items, meta } = await vouchers.findForCampaign(handout.id, {
        page: 1,
        limit: 10,
      } as never);

      expect(meta.total).toBe(1);
      expect(items[0]).toMatchObject({
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        status: UserVoucherStatus.AVAILABLE,
        source: UserVoucherSource.GRANTED,
      });
    });
  });

  describe('when the campaign is over', () => {
    it('shows an unused voucher as expired at once and the cron marks it', async () => {
      const running = await campaign();
      const user = await client();
      const added = await vouchers.claim(user.id, running.code!);
      const page = { page: 1, limit: 10 } as never;

      await dataSource.manager.update(VoucherCampaign, running.id, {
        status: VoucherCampaignStatus.ENDED,
        endedAt: new Date(),
      });

      const usable = await vouchers.findMine(user.id, page);
      expect(usable.items).toHaveLength(0);
      const expired = await vouchers.findMine(user.id, {
        page: 1,
        limit: 10,
        status: UserVoucherStatus.EXPIRED,
      } as never);
      expect(expired.items.map((item) => item.id)).toEqual([added.id]);
      expect(expired.items[0].status).toBe(UserVoucherStatus.EXPIRED);

      expect(await vouchers.expireFinished()).toBeGreaterThanOrEqual(1);
      const row = await dataSource.manager.findOneByOrFail(UserVoucher, {
        id: added.id,
      });
      expect(row.status).toBe(UserVoucherStatus.EXPIRED);
    });

    it('also when its time ran out before the campaign cron ended it', async () => {
      const running = await campaign();
      const user = await client();
      const added = await vouchers.claim(user.id, running.code!);
      await dataSource.manager.update(VoucherCampaign, running.id, {
        endsAt: new Date(Date.now() - 1000),
      });

      await vouchers.expireFinished();

      const row = await dataSource.manager.findOneByOrFail(UserVoucher, {
        id: added.id,
      });
      expect(row.status).toBe(UserVoucherStatus.EXPIRED);
    });
  });
});
