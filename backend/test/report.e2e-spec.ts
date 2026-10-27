import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { ConsultationService } from 'src/modules/consultation/consultation.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { NotificationType } from 'src/modules/notification/enums/notification-type.enum';
import {
  ReportCategory,
  ReportStatus,
} from 'src/modules/report/enums/report.enums';
import { ReportService } from 'src/modules/report/report.service';
import { User } from 'src/modules/user/entities/user.entity';
import { SystemWalletCode } from 'src/modules/wallet/enums/wallet.enums';
import { DataSource } from 'typeorm';
import {
  ConsultationFixtures,
  DURATION_MINUTES,
  MINUTE_MS,
  PRICE,
  TestLawyer,
} from './consultation-fixtures';

const BALANCE = 1_000_000;
const DESCRIPTION = 'Luật sư trả lời qua loa, không đúng vấn đề tôi hỏi.';

// ReportService against the real database (see ConsultationFixtures): the
// consultations go through the real booking and lifecycle, with their dates
// moved into the past instead of waiting. With the default 10% fee, a
// 300,000 consultation releases 270,000 to the lawyer and 30,000 to the
// platform.
//
//   npm run test:e2e -- report
describe('ReportService (database)', () => {
  const fixtures = new ConsultationFixtures('report-test');
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let consultations: ConsultationService;
  let reports: ReportService;
  let admin: User;

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    consultations = fixtures.moduleRef.get(ConsultationService);
    reports = fixtures.moduleRef.get(ReportService);
    admin = await fixtures.createUser(Role.ADMIN);
  });

  afterAll(() => fixtures.cleanUp());

  interface Booked {
    lawyer: TestLawyer;
    client: User;
    slug: string;
    id: number;
  }

  // A fresh lawyer and client, booked, accepted and — when `complete` —
  // taken to completed (earning released, on hold until settleAt).
  async function consultation(complete = true): Promise<Booked> {
    const lawyer = await fixtures.createLawyer();
    const client = await fixtures.createUser(Role.USER, BALANCE);
    const { slug } = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn về hợp đồng lao động.',
    });
    await lifecycle.accept(lawyer.user.id, slug);
    const { id } = await dataSource.manager.findOneByOrFail(Consultation, {
      slug,
    });
    if (complete) {
      const startAt = new Date(Date.now() - 2 * DURATION_MINUTES * MINUTE_MS);
      await dataSource.manager.update(Consultation, id, {
        startAt,
        endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
      });
      await lifecycle.start(id);
      await lifecycle.submitSummary(lawyer.user.id, slug, {
        summary: 'Đã trao đổi.',
        legalBasis: 'Bộ luật Lao động 2019.',
        recommendations: 'Gửi đơn tới hoà giải viên.',
      });
    }
    return { lawyer, client, slug, id };
  }

  const reload = (id: number) =>
    dataSource.manager.findOneByOrFail(Consultation, { id });

  const typesOf = async (userId: number) =>
    (
      await dataSource.manager.find(Notification, {
        where: { userId },
        order: { id: 'ASC' },
      })
    ).map((notification) => notification.type);

  async function dispute(booked: Booked) {
    return reports.create(booked.client.id, booked.slug, {
      category: ReportCategory.DISPUTE_REFUND,
      description: DESCRIPTION,
    });
  }

  it('takes a report about the lawyer once per kind, and tells the admins', async () => {
    const booked = await consultation(false);
    const report = await reports.create(booked.client.id, booked.slug, {
      category: ReportCategory.MISCONDUCT,
      description: DESCRIPTION,
    });
    expect(report).toMatchObject({ category: 'misconduct', status: 'open' });
    await expect(
      reports.create(booked.client.id, booked.slug, {
        category: ReportCategory.MISCONDUCT,
        description: DESCRIPTION,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    // Another kind is a separate report.
    await reports.create(booked.client.id, booked.slug, {
      category: ReportCategory.QUALITY,
      description: DESCRIPTION,
    });

    expect(await typesOf(admin.id)).toEqual(
      expect.arrayContaining([NotificationType.REPORT_SUBMITTED]),
    );
    // The lawyer isn't told about reports, only about disputes.
    expect(await typesOf(booked.lawyer.user.id)).not.toContain(
      NotificationType.REPORT_SUBMITTED,
    );
    const detail = await consultations.findOneForClient(
      booked.client.id,
      booked.slug,
    );
    expect(detail.reports.map((item) => item.category)).toEqual([
      'quality',
      'misconduct',
    ]);
    expect(detail).toMatchObject({ canReport: true, canDispute: false });
  });

  it('refuses a report on a request nobody answered, or someone else’s', async () => {
    const lawyer = await fixtures.createLawyer();
    const client = await fixtures.createUser(Role.USER, BALANCE);
    const { slug } = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: 'Câu hỏi.',
    });
    await expect(
      reports.create(client.id, slug, {
        category: ReportCategory.OTHER,
        description: DESCRIPTION,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    const other = await fixtures.createUser(Role.USER);
    await expect(
      reports.create(other.id, slug, {
        category: ReportCategory.OTHER,
        description: DESCRIPTION,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('freezes a disputed consultation: no settling until an admin decides', async () => {
    const booked = await consultation();
    expect(
      await consultations.findOneForClient(booked.client.id, booked.slug),
    ).toMatchObject({ canDispute: true });

    await dispute(booked);
    expect(await reload(booked.id)).toMatchObject({
      status: 'disputed',
      settlementStatus: 'released',
    });
    expect(await typesOf(booked.lawyer.user.id)).toContain(
      NotificationType.DISPUTE_OPENED,
    );
    expect(await typesOf(admin.id)).toContain(NotificationType.DISPUTE_OPENED);
    await expect(dispute(booked)).rejects.toBeInstanceOf(ConflictException);

    // The hold runs out meanwhile: still not settled.
    await dataSource.manager.update(Consultation, booked.id, {
      settleAt: new Date(Date.now() - MINUTE_MS),
    });
    expect(await lifecycle.settle(booked.id)).toBe(false);
    expect(await fixtures.balancesOf(booked.lawyer.user.id)).toMatchObject({
      balance: 0,
    });
    const forLawyer = await consultations.findOneForLawyer(
      booked.lawyer.user.id,
      booked.slug,
    );
    expect(forLawyer.dispute).toMatchObject({
      description: DESCRIPTION,
      status: 'open',
    });
  });

  it('only lets a consultation be disputed while its earning is on hold', async () => {
    const booked = await consultation();
    await dataSource.manager.update(Consultation, booked.id, {
      settleAt: new Date(Date.now() - MINUTE_MS),
    });
    await expect(dispute(booked)).rejects.toBeInstanceOf(ConflictException);
    expect(await reload(booked.id)).toMatchObject({ status: 'completed' });
  });

  it('dismissing a dispute gives the earning back to the settle job', async () => {
    const booked = await consultation();
    const { id: reportId } = await dispute(booked);
    expect(await reports.markReviewing(reportId)).toMatchObject({
      status: 'reviewing',
    });

    const closed = await reports.resolve(reportId, admin.id, {
      outcome: ReportStatus.DISMISSED,
      adminNote: 'Luật sư đã tư vấn đúng nội dung.',
    });
    expect(closed).toMatchObject({ status: 'dismissed', refundAmount: null });
    expect(await reload(booked.id)).toMatchObject({
      status: 'completed',
      settlementStatus: 'released',
    });
    for (const userId of [booked.client.id, booked.lawyer.user.id]) {
      expect(await typesOf(userId)).toContain(
        NotificationType.DISPUTE_DISMISSED,
      );
    }
    await expect(
      reports.resolve(reportId, admin.id, {
        outcome: ReportStatus.DISMISSED,
        adminNote: 'Lần hai.',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    await dataSource.manager.update(Consultation, booked.id, {
      settleAt: new Date(Date.now() - MINUTE_MS),
    });
    expect(await lifecycle.settle(booked.id)).toBe(true);
    expect(await fixtures.balancesOf(booked.lawyer.user.id)).toEqual({
      balance: 270_000,
      pendingBalance: 0,
    });
  });

  it('refunds part of a dispute 90/10 and settles the rest for the lawyer at once', async () => {
    const booked = await consultation();
    const { id: reportId } = await dispute(booked);
    const revenue = await fixtures.systemBalance(
      SystemWalletCode.PLATFORM_REVENUE,
    );

    await expect(
      reports.resolve(reportId, admin.id, {
        outcome: ReportStatus.RESOLVED,
        adminNote: 'Quá giá.',
        refundAmount: PRICE + 1,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const closed = await reports.resolve(reportId, admin.id, {
      outcome: ReportStatus.RESOLVED,
      adminNote: 'Hoàn một phần vì tư vấn chưa đủ.',
      refundAmount: 100_000,
    });
    expect(closed).toMatchObject({ status: 'resolved', refundAmount: 100_000 });
    expect(await reload(booked.id)).toMatchObject({
      status: 'completed',
      settlementStatus: 'partially_refunded',
    });
    expect(await fixtures.balanceOf(booked.client.id)).toBe(
      BALANCE - PRICE + 100_000,
    );
    // 90,000 of the refund from the lawyer, the rest of 270,000 settled.
    expect(await fixtures.balancesOf(booked.lawyer.user.id)).toEqual({
      balance: 180_000,
      pendingBalance: 0,
    });
    expect(
      await fixtures.systemBalance(SystemWalletCode.PLATFORM_REVENUE),
    ).toBe(revenue - 10_000);
    // Nothing left for the cron.
    await dataSource.manager.update(Consultation, booked.id, {
      settleAt: new Date(Date.now() - MINUTE_MS),
    });
    expect(await lifecycle.settle(booked.id)).toBe(false);
    for (const userId of [booked.client.id, booked.lawyer.user.id]) {
      expect(await typesOf(userId)).toContain(
        NotificationType.DISPUTE_RESOLVED,
      );
    }
  });

  it('refunds a dispute in full, leaving the lawyer nothing', async () => {
    const booked = await consultation();
    const { id: reportId } = await dispute(booked);
    await reports.resolve(reportId, admin.id, {
      outcome: ReportStatus.RESOLVED,
      adminNote: 'Luật sư không tư vấn.',
      refundAmount: PRICE,
    });
    expect(await reload(booked.id)).toMatchObject({
      settlementStatus: 'refunded',
    });
    expect(await fixtures.balanceOf(booked.client.id)).toBe(BALANCE);
    expect(await fixtures.balancesOf(booked.lawyer.user.id)).toEqual({
      balance: 0,
      pendingBalance: 0,
    });
  });

  it('closes a report once when two admins decide at the same time', async () => {
    const booked = await consultation();
    const { id: reportId } = await dispute(booked);
    const results = await Promise.allSettled([
      reports.resolve(reportId, admin.id, {
        outcome: ReportStatus.RESOLVED,
        adminNote: 'Hoàn.',
        refundAmount: 50_000,
      }),
      reports.resolve(reportId, admin.id, {
        outcome: ReportStatus.RESOLVED,
        adminNote: 'Hoàn.',
        refundAmount: 50_000,
      }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await fixtures.balanceOf(booked.client.id)).toBe(
      BALANCE - PRICE + 50_000,
    );
  });

  it('refuses a refund on a report that is not a dispute', async () => {
    const booked = await consultation();
    const { id: reportId } = await reports.create(
      booked.client.id,
      booked.slug,
      { category: ReportCategory.QUALITY, description: DESCRIPTION },
    );
    await expect(
      reports.resolve(reportId, admin.id, {
        outcome: ReportStatus.RESOLVED,
        adminNote: 'Đã nhắc luật sư.',
        refundAmount: 10_000,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await reports.resolve(reportId, admin.id, {
      outcome: ReportStatus.RESOLVED,
      adminNote: 'Đã nhắc luật sư.',
    });
    expect(await typesOf(booked.client.id)).toContain(
      NotificationType.REPORT_RESOLVED,
    );
    // Money untouched.
    expect(await reload(booked.id)).toMatchObject({
      status: 'completed',
      settlementStatus: 'released',
    });
  });
});
