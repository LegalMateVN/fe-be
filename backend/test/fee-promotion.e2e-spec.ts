import { BadRequestException } from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { AuditLog } from 'src/modules/audit-log/entities/audit-log.entity';
import { AuditAction } from 'src/modules/audit-log/enums/audit-log.enums';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { ConsultationService } from 'src/modules/consultation/consultation.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { EarningsService } from 'src/modules/earnings/earnings.service';
import { EarningsModule } from 'src/modules/earnings/earnings.module';
import { LawyerFeePromotionMember } from 'src/modules/fee-promotion/entities/lawyer-fee-promotion-member.entity';
import { LawyerFeePromotion } from 'src/modules/fee-promotion/entities/lawyer-fee-promotion.entity';
import {
  FeePromotionAudience,
  FeePromotionStatus,
} from 'src/modules/fee-promotion/enums/fee-promotion.enums';
import { FeePromotionNoticeService } from 'src/modules/fee-promotion/fee-promotion-notice.service';
import { FeePromotionService } from 'src/modules/fee-promotion/fee-promotion.service';
import { FeePromotionModule } from 'src/modules/fee-promotion/fee-promotion.module';
import { LawyerModule } from 'src/modules/lawyer/lawyer.module';
import { LawyerOfferingService } from 'src/modules/lawyer/lawyer-offering.service';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { NotificationType } from 'src/modules/notification/enums/notification-type.enum';
import { PlatformSetting } from 'src/modules/platform-settings/entities/platform-setting.entity';
import { PracticeArea } from 'src/modules/practice-area/entities/practice-area.entity';
import { User } from 'src/modules/user/entities/user.entity';
import { DataSource, In } from 'typeorm';
import {
  ConsultationFixtures,
  DURATION_MINUTES,
  MINUTE_MS,
  PRICE,
  TestLawyer,
} from './consultation-fixtures';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// Fee programmes for lawyers (accountant-voucher.md § B8 L2) against the
// real database: made by the admin, charged at hire time (the lowest fee
// running, a limit per lawyer), who joins, and the notices.
//
// Only list and practice-area programmes, the area made by this spec: an
// every-lawyer one would take in (and notify) the database's real lawyers.
//
//   npm run test:e2e -- fee-promotion
describe('Lawyer fee programmes (database)', () => {
  const fixtures = new ConsultationFixtures('fee-promotion-test', [
    LawyerModule,
    EarningsModule,
    FeePromotionModule,
  ]);
  let dataSource: DataSource;
  let promotions: FeePromotionService;
  let notices: FeePromotionNoticeService;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let consultations: ConsultationService;
  let offering: LawyerOfferingService;
  let earnings: EarningsService;
  let admin: User;
  let area: PracticeArea;
  let original: Pick<PlatformSetting, 'platformFeePercent'>;
  const made: number[] = [];

  beforeAll(async () => {
    await fixtures.init();
    ({ dataSource } = fixtures);
    promotions = fixtures.moduleRef.get(FeePromotionService);
    notices = fixtures.moduleRef.get(FeePromotionNoticeService);
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    consultations = fixtures.moduleRef.get(ConsultationService);
    offering = fixtures.moduleRef.get(LawyerOfferingService);
    earnings = fixtures.moduleRef.get(EarningsService);
    original = { platformFeePercent: fixtures.settings.platformFeePercent };
    await dataSource.manager.update(
      PlatformSetting,
      { id: 1 },
      { platformFeePercent: 10 },
    );
    admin = await fixtures.createUser(Role.ADMIN);
    const tag = Date.now().toString(36);
    area = await dataSource.manager.save(PracticeArea, {
      name: `Lĩnh vực thử ${tag}`,
      nameEn: `Test area ${tag}`,
      slug: `fee-promotion-test-${tag}`,
      isActive: false,
    });
  });

  afterAll(async () => {
    await dataSource.manager.delete(LawyerFeePromotion, { id: In(made) });
    await dataSource.manager.update(PlatformSetting, { id: 1 }, original);
    await fixtures.cleanUp();
    await dataSource.manager
      .delete(PracticeArea, { id: area.id })
      .catch(() => undefined);
  });

  const lawyer = (overrides = {}) => fixtures.createLawyer(overrides);

  const listProgramme = async (
    lawyers: TestLawyer[],
    fields: Partial<{
      feePercent: number;
      startsAt: Date;
      endsAt: Date;
      maxConsultationsPerLawyer: number | null;
      name: string;
    }> = {},
  ) => {
    const created = await promotions.create(admin.id, {
      name: fields.name ?? 'Tháng đất đai',
      feePercent: fields.feePercent ?? 5,
      startsAt: fields.startsAt ?? new Date(),
      endsAt: fields.endsAt ?? new Date(Date.now() + 10 * DAY_MS),
      audience: FeePromotionAudience.LAWYERS,
      emails: lawyers.map((item) => item.user.email),
      maxConsultationsPerLawyer: fields.maxConsultationsPerLawyer ?? null,
    });
    made.push(created.id);
    return created;
  };

  const hire = async (target: TestLawyer, startAt = target.startAt) => {
    const client = await fixtures.createUser(Role.USER, PRICE);
    const result = await booking.bookScheduled(client.id, {
      serviceId: target.service.id,
      startAt: startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn về tranh chấp đất đai.',
    });
    const row = await dataSource.manager.findOneByOrFail(Consultation, {
      slug: result.slug,
    });
    return { client, row };
  };

  const slot = (target: TestLawyer, n: number) =>
    new Date(target.startAt.getTime() + n * DURATION_MINUTES * MINUTE_MS);

  const bells = (userId: number) =>
    dataSource.manager.find(Notification, {
      where: {
        userId,
        type: In([
          NotificationType.FEE_PROMOTION_JOINED,
          NotificationType.FEE_PROMOTION_ENDING,
          NotificationType.FEE_PROMOTION_ENDED,
        ]),
      },
      order: { id: 'ASC' },
    });

  describe('making one', () => {
    it('refuses a fee not below the standard one', async () => {
      const target = await lawyer();
      await expect(
        listProgramme([target], { feePercent: 10 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('refuses a list with no approved lawyer, and reports unknown emails', async () => {
      await expect(
        promotions.create(admin.id, {
          name: 'Không ai',
          feePercent: 5,
          startsAt: new Date(),
          endsAt: new Date(Date.now() + DAY_MS),
          audience: FeePromotionAudience.LAWYERS,
          emails: ['no-such-lawyer@example.com'],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      const target = await lawyer();
      const created = await promotions.create(admin.id, {
        name: 'Một người',
        feePercent: 5,
        startsAt: new Date(Date.now() - MINUTE_MS),
        endsAt: new Date(Date.now() + DAY_MS),
        audience: FeePromotionAudience.LAWYERS,
        emails: [target.user.email.toUpperCase(), 'no-such-lawyer@example.com'],
      });
      made.push(created.id);
      expect(created).toMatchObject({
        status: FeePromotionStatus.RUNNING,
        memberCount: 1,
        notFound: ['no-such-lawyer@example.com'],
      });
      // Ids restart when the migration is run again, so take the newest line.
      const audit = await dataSource.manager.findOneOrFail(AuditLog, {
        where: {
          action: AuditAction.LAWYER_FEE_PROMOTION_CREATED,
          targetId: created.id,
        },
        order: { createdAt: 'DESC' },
      });
      expect(audit.actorId).toBe(admin.id);
      expect(audit.data).toMatchObject({ feePercent: 5, lawyerCount: 1 });
    });
  });

  describe('hiring', () => {
    it("charges the programme's fee and names it for the lawyer", async () => {
      const target = await lawyer();
      const programme = await listProgramme([target]);

      const fee = await offering.findMyFee(target.user.id);
      expect(fee.feePromotions).toEqual([
        expect.objectContaining({
          id: programme.id,
          percent: 5,
          remaining: null,
        }),
      ]);

      const { row } = await hire(target);
      expect(row).toMatchObject({
        platformFeePercent: 5,
        standardFeePercent: 10,
        feePromotionId: programme.id,
        platformFee: PRICE * 0.05,
        lawyerEarning: PRICE * 0.95,
      });
      const seen = await consultations.findOneForLawyer(
        target.user.id,
        row.slug,
      );
      expect(seen).toMatchObject({ feePromotionName: 'Tháng đất đai' });
      const listed = await earnings.getRows(target.user.id, {
        page: 1,
        limit: 10,
        skip: 0,
      });
      expect(listed.items[0]).toMatchObject({
        feePromotionName: 'Tháng đất đai',
      });
    });

    it('takes the lowest fee running: programme or new-lawyer fee', async () => {
      const newLawyer = {
        newLawyerFeePercent: 7,
        newLawyerFeeEndsAt: new Date(Date.now() + DAY_MS),
      };
      const lower = await lawyer(newLawyer);
      await listProgramme([lower], { feePercent: 8, name: 'Cao hơn' });
      const best = await listProgramme([lower], {
        feePercent: 6,
        name: 'Thấp nhất',
      });
      expect((await hire(lower)).row).toMatchObject({
        platformFeePercent: 6,
        feePromotionId: best.id,
      });

      const higher = await lawyer(newLawyer);
      await listProgramme([higher], { feePercent: 8 });
      expect((await hire(higher)).row).toMatchObject({
        platformFeePercent: 7,
        feePromotionId: null,
      });
    });

    it('stops at the per-lawyer limit, and a cancelled one gives its place back', async () => {
      const target = await lawyer();
      const programme = await listProgramme([target], {
        maxConsultationsPerLawyer: 1,
      });

      const first = await hire(target, slot(target, -1));
      expect(first.row.feePromotionId).toBe(programme.id);
      const second = await hire(target, slot(target, 0));
      expect(second.row).toMatchObject({
        platformFeePercent: 10,
        feePromotionId: null,
      });
      expect((await offering.findMyFee(target.user.id)).feePromotions).toEqual(
        [],
      );

      await lifecycle.cancel('client', first.client.id, first.row.slug, null);
      expect((await hire(target, slot(target, 1))).row.feePromotionId).toBe(
        programme.id,
      );
    });

    it('gives the last place of a limit to one of two clients hiring at once', async () => {
      const target = await lawyer();
      const programme = await listProgramme([target], {
        maxConsultationsPerLawyer: 1,
      });
      const rows = await Promise.all([
        hire(target, slot(target, -1)),
        hire(target, slot(target, 1)),
      ]);
      expect(
        rows.filter(({ row }) => row.feePromotionId === programme.id),
      ).toHaveLength(1);
    });

    it('charges the standard fee before it starts and after it ends', async () => {
      const target = await lawyer();
      await listProgramme([target], {
        startsAt: new Date(Date.now() + DAY_MS),
        endsAt: new Date(Date.now() + 2 * DAY_MS),
      });
      const running = await listProgramme([target], { feePercent: 4 });
      await promotions.end(running.id, admin.id);
      await expect(promotions.end(running.id, admin.id)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect((await hire(target)).row).toMatchObject({
        platformFeePercent: 10,
        feePromotionId: null,
      });
    });
  });

  describe('joining and notices', () => {
    it('takes in the lawyers of its practice areas and tells each once', async () => {
      const inArea = await lawyer();
      const outside = await lawyer();
      await dataSource.query(
        `INSERT INTO "LawyerPracticeAreas" ("lawyerProfileId", "practiceAreaId") VALUES ($1, $2)`,
        [inArea.profile.id, area.id],
      );
      const created = await promotions.create(admin.id, {
        name: 'Tháng lĩnh vực thử',
        feePercent: 5,
        startsAt: new Date(),
        endsAt: new Date(Date.now() + 5 * DAY_MS),
        audience: FeePromotionAudience.PRACTICE_AREAS,
        practiceAreaIds: [area.id],
      });
      made.push(created.id);
      expect(created.memberCount).toBe(0);

      await notices.sendDue(new Date());
      await notices.sendDue(new Date());
      const members = await dataSource.manager.findBy(
        LawyerFeePromotionMember,
        {
          promotionId: created.id,
        },
      );
      expect(members.map((member) => member.lawyerProfileId)).toEqual([
        inArea.profile.id,
      ]);
      const [joined, ...more] = await bells(inArea.user.id);
      expect(more).toHaveLength(0);
      expect(joined).toMatchObject({
        type: NotificationType.FEE_PROMOTION_JOINED,
        data: {
          promotionId: created.id,
          name: 'Tháng lĩnh vực thử',
          percent: 5,
          standardPercent: 10,
        },
      });
      expect(await bells(outside.user.id)).toHaveLength(0);
      expect((await hire(inArea)).row.feePromotionId).toBe(created.id);
    });

    it('says when it ends in 24 hours, and when an admin ends it early', async () => {
      const target = await lawyer();
      const programme = await listProgramme([target], {
        endsAt: new Date(Date.now() + 3 * DAY_MS),
      });
      await notices.sendDue(new Date());
      expect((await bells(target.user.id)).map((bell) => bell.type)).toEqual([
        NotificationType.FEE_PROMOTION_JOINED,
      ]);

      // Two and a half days on: one day left at most.
      await notices.sendDue(new Date(Date.now() + 2.5 * DAY_MS));
      await promotions.end(programme.id, admin.id);
      await notices.sendDue(new Date());
      await notices.sendDue(new Date());
      expect((await bells(target.user.id)).map((bell) => bell.type)).toEqual([
        NotificationType.FEE_PROMOTION_JOINED,
        NotificationType.FEE_PROMOTION_ENDING,
        NotificationType.FEE_PROMOTION_ENDED,
      ]);
    });

    it('tells a list programme’s lawyers only once it starts', async () => {
      const target = await lawyer();
      await listProgramme([target], {
        startsAt: new Date(Date.now() + DAY_MS),
        endsAt: new Date(Date.now() + 1.5 * DAY_MS),
      });
      await notices.sendDue(new Date());
      expect(await bells(target.user.id)).toHaveLength(0);

      // Started, with under a day left: the welcome says it all.
      await notices.sendDue(new Date(Date.now() + DAY_MS + MINUTE_MS));
      await notices.sendDue(new Date(Date.now() + DAY_MS + 2 * MINUTE_MS));
      expect((await bells(target.user.id)).map((bell) => bell.type)).toEqual([
        NotificationType.FEE_PROMOTION_JOINED,
      ]);
    });
  });

  it('lists them for the admin, running first, with who is in', async () => {
    const target = await lawyer();
    const programme = await listProgramme([target], { name: 'Danh sách' });
    await hire(target);
    const page = await promotions.findAll({
      page: 1,
      limit: 50,
      skip: 0,
      status: FeePromotionStatus.RUNNING,
    });
    expect(page.items.find((item) => item.id === programme.id)).toMatchObject({
      memberCount: 1,
      usedCount: 1,
      createdBy: { id: admin.id },
    });
    const lawyers = await promotions.members(programme.id, {
      page: 1,
      limit: 10,
      skip: 0,
    });
    expect(lawyers.items).toEqual([
      expect.objectContaining({
        lawyerProfileId: target.profile.id,
        email: target.user.email,
        usedCount: 1,
      }),
    ]);
  });
});
