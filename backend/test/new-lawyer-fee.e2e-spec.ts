import { BadRequestException } from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { LawyerProfile } from 'src/modules/lawyer/entities/lawyer-profile.entity';
import { VerificationStatus } from 'src/modules/lawyer/enums/lawyer.enums';
import { LawyerAdminService } from 'src/modules/lawyer/lawyer-admin.service';
import { LawyerModule } from 'src/modules/lawyer/lawyer.module';
import { LawyerOfferingService } from 'src/modules/lawyer/lawyer-offering.service';
import { NewLawyerFeeNoticeService } from 'src/modules/lawyer/new-lawyer-fee-notice.service';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { NotificationType } from 'src/modules/notification/enums/notification-type.enum';
import { PlatformSetting } from 'src/modules/platform-settings/entities/platform-setting.entity';
import { PlatformSettingsService } from 'src/modules/platform-settings/platform-settings.service';
import { DataSource, In } from 'typeorm';
import {
  ConsultationFixtures,
  DURATION_MINUTES,
  MINUTE_MS,
  PRICE,
  TestLawyer,
} from './consultation-fixtures';

const HOUR_MS = 60 * 60 * 1000;

// The new-lawyer fee (accountant-voucher.md § B8 L1) against the real
// database: given on approval, charged at hire time, and its three notices.
//
//   npm run test:e2e -- new-lawyer-fee
describe('New-lawyer fee (database)', () => {
  const fixtures = new ConsultationFixtures('new-lawyer-fee-test', [
    LawyerModule,
  ]);
  let dataSource: DataSource;
  let admin: LawyerAdminService;
  let booking: ConsultationBookingService;
  let offering: LawyerOfferingService;
  let notices: NewLawyerFeeNoticeService;
  let original: Pick<
    PlatformSetting,
    'platformFeePercent' | 'newLawyerFeePercent' | 'newLawyerPromoHours'
  >;

  const setSettings = (values: Partial<PlatformSetting>) =>
    dataSource.manager.update(PlatformSetting, { id: 1 }, values);

  beforeAll(async () => {
    await fixtures.init();
    ({ dataSource } = fixtures);
    admin = fixtures.moduleRef.get(LawyerAdminService);
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    offering = fixtures.moduleRef.get(LawyerOfferingService);
    notices = fixtures.moduleRef.get(NewLawyerFeeNoticeService);
    const { platformFeePercent, newLawyerFeePercent, newLawyerPromoHours } =
      fixtures.settings;
    original = { platformFeePercent, newLawyerFeePercent, newLawyerPromoHours };
    await setSettings({
      platformFeePercent: 10,
      newLawyerFeePercent: 7,
      newLawyerPromoHours: 72,
    });
  });

  afterAll(async () => {
    await setSettings(original);
    await fixtures.cleanUp();
  });

  const pendingLawyer = () =>
    fixtures.createLawyer({
      verificationStatus: VerificationStatus.PENDING,
      approvedAt: null,
    });

  const approved = async (): Promise<TestLawyer> => {
    const lawyer = await pendingLawyer();
    const staff = await fixtures.createUser(Role.ADMIN);
    await admin.approve(lawyer.profile.id, staff.id);
    const profile = await dataSource.manager.findOneByOrFail(LawyerProfile, {
      id: lawyer.profile.id,
    });
    return { ...lawyer, profile };
  };

  const hire = async (lawyer: TestLawyer, startAt = lawyer.startAt) => {
    const client = await fixtures.createUser(Role.USER, PRICE);
    const result = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn về hợp đồng thuê nhà.',
    });
    return dataSource.manager.findOneByOrFail(Consultation, {
      slug: result.slug,
    });
  };

  const feeNotifications = (userId: number) =>
    dataSource.manager.find(Notification, {
      where: {
        userId,
        type: In([
          NotificationType.NEW_LAWYER_FEE_STARTED,
          NotificationType.NEW_LAWYER_FEE_ENDING,
          NotificationType.NEW_LAWYER_FEE_ENDED,
        ]),
      },
      order: { id: 'ASC' },
    });

  it('gives a newly approved lawyer the lower fee for promoHours', async () => {
    const before = Date.now();
    const { profile } = await approved();

    expect(profile.newLawyerFeePercent).toBe(7);
    const endsAt = profile.newLawyerFeeEndsAt!.getTime();
    expect(endsAt).toBeGreaterThanOrEqual(before + 72 * HOUR_MS);
    expect(endsAt).toBeLessThanOrEqual(Date.now() + 72 * HOUR_MS);
    expect(profile.newLawyerFeeEndingSentAt).toBeNull();
  });

  it('keeps the first promotion when a profile is approved again', async () => {
    const { profile } = await approved();
    await dataSource.manager.update(
      LawyerProfile,
      { id: profile.id },
      { verificationStatus: VerificationStatus.PENDING },
    );
    const staff = await fixtures.createUser(Role.ADMIN);
    await admin.approve(profile.id, staff.id);

    const again = await dataSource.manager.findOneByOrFail(LawyerProfile, {
      id: profile.id,
    });
    expect(again.newLawyerFeeEndsAt).toEqual(profile.newLawyerFeeEndsAt);
  });

  it('gives nothing while the promotion is off', async () => {
    await setSettings({ newLawyerPromoHours: 0 });
    try {
      const { profile } = await approved();
      expect(profile.newLawyerFeePercent).toBeNull();
      expect(profile.newLawyerFeeEndsAt).toBeNull();
    } finally {
      await setSettings({ newLawyerPromoHours: 72 });
    }
  });

  it('skips the 24-hours-left notice for a promotion of a day or less', async () => {
    await setSettings({ newLawyerPromoHours: 24 });
    try {
      const { profile } = await approved();
      expect(profile.newLawyerFeeEndingSentAt).not.toBeNull();
    } finally {
      await setSettings({ newLawyerPromoHours: 72 });
    }
  });

  it('charges the lower fee to clients who hire before the end, the standard one after', async () => {
    const lawyer = await approved();
    expect(await offering.findMyFee(lawyer.user.id)).toEqual({
      platformFeePercent: 10,
      newLawyerFee: {
        percent: 7,
        standardPercent: 10,
        endsAt: lawyer.profile.newLawyerFeeEndsAt,
      },
      feePromotions: [],
    });

    const during = await hire(lawyer);
    expect(during).toMatchObject({
      platformFeePercent: 7,
      standardFeePercent: 10,
      platformFee: Math.round(PRICE * 0.07),
      lawyerEarning: PRICE - Math.round(PRICE * 0.07),
    });

    // The promotion is over: the booking made during it keeps 7%.
    await dataSource.manager.update(
      LawyerProfile,
      { id: lawyer.profile.id },
      { newLawyerFeeEndsAt: new Date(Date.now() - 1000) },
    );
    expect((await offering.findMyFee(lawyer.user.id)).newLawyerFee).toBeNull();
    const after = await hire(
      lawyer,
      new Date(lawyer.startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    );
    expect(after).toMatchObject({
      platformFeePercent: 10,
      standardFeePercent: 10,
      platformFee: Math.round(PRICE * 0.1),
    });
    expect(
      await dataSource.manager.findOneByOrFail(Consultation, { id: during.id }),
    ).toMatchObject({ platformFeePercent: 7 });
  });

  it('charges a lawyer without a promotion the standard fee', async () => {
    const lawyer = await fixtures.createLawyer();
    expect(await hire(lawyer)).toMatchObject({
      platformFeePercent: 10,
      standardFeePercent: 10,
    });
  });

  it('sends the welcome, the 24-hours-left and the end notice once each', async () => {
    const { profile, user } = await approved();
    const endsAt = profile.newLawyerFeeEndsAt!;
    const mails = () =>
      fixtures.feeNotices.filter((notice) => notice.to === user.email);
    const data = {
      percent: 7,
      standardPercent: 10,
      endsAt: endsAt.toISOString(),
    };

    await notices.sendDue(new Date());
    await notices.sendDue(new Date());
    expect(await feeNotifications(user.id)).toEqual([
      expect.objectContaining({ type: 'new_lawyer_fee_started', data }),
    ]);
    expect(mails()).toEqual([
      {
        to: user.email,
        mail: expect.objectContaining({
          kind: 'started',
          percent: 7,
          standardPercent: 10,
          endsAt,
        }) as unknown,
      },
    ]);

    // 25 hours before the end: not yet.
    await notices.sendDue(new Date(endsAt.getTime() - 25 * HOUR_MS));
    expect(await feeNotifications(user.id)).toHaveLength(1);

    const dayBefore = new Date(endsAt.getTime() - 23 * HOUR_MS);
    await notices.sendDue(dayBefore);
    await notices.sendDue(dayBefore);
    expect((await feeNotifications(user.id)).map((row) => row.type)).toEqual([
      'new_lawyer_fee_started',
      'new_lawyer_fee_ending',
    ]);

    const over = new Date(endsAt.getTime() + 60_000);
    await notices.sendDue(over);
    await notices.sendDue(over);
    const rows = await feeNotifications(user.id);
    expect(rows.map((row) => row.type)).toEqual([
      'new_lawyer_fee_started',
      'new_lawyer_fee_ending',
      'new_lawyer_fee_ended',
    ]);
    expect(rows[2].data).toEqual(data);
    expect(mails().map((notice) => notice.mail.kind)).toEqual([
      'started',
      'ending',
      'ended',
    ]);
  });

  it('sends only the end notice when the job comes back after the end', async () => {
    const { profile, user } = await approved();
    await notices.sendDue(
      new Date(profile.newLawyerFeeEndsAt!.getTime() + HOUR_MS),
    );

    expect((await feeNotifications(user.id)).map((row) => row.type)).toEqual([
      'new_lawyer_fee_ended',
    ]);
    const after = await dataSource.manager.findOneByOrFail(LawyerProfile, {
      id: profile.id,
    });
    expect(after.newLawyerFeeStartedSentAt).not.toBeNull();
    expect(after.newLawyerFeeEndingSentAt).not.toBeNull();
  });

  it('refuses a new-lawyer fee above the standard fee', async () => {
    const settingsService = fixtures.moduleRef.get(PlatformSettingsService);
    const staff = await fixtures.createUser(Role.ADMIN);
    await expect(
      settingsService.update({ newLawyerFeePercent: 11 }, staff.id),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
