import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import {
  ConsultationSchedulerService,
  SchedulerTask,
} from 'src/modules/consultation/consultation-scheduler.service';
import { ConsultationService } from 'src/modules/consultation/consultation.service';
import {
  ClientConsultationTab,
  LawyerConsultationTab,
  QueryClientConsultationsDto,
  QueryLawyerConsultationsDto,
} from 'src/modules/consultation/dto/query-consultation.dto';
import { ConsultationEvent } from 'src/modules/consultation/entities/consultation-event.entity';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import {
  ConsultationEventType,
  ConsultationStatus,
  ReminderKind,
} from 'src/modules/consultation/enums/consultation.enums';
import { LawyerProfile } from 'src/modules/lawyer/entities/lawyer-profile.entity';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { NotificationType } from 'src/modules/notification/enums/notification-type.enum';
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

// ConsultationLifecycleService and the cron's selection
// (ConsultationSchedulerService.findDue) against the real database. Time is
// moved by rewriting a consultation's dates, so nothing waits. The cron
// steps are called per consultation rather than through run(), which would
// also process whatever else is due in the local database.
//
//   npm run test:e2e -- consultation-lifecycle
describe('ConsultationLifecycleService (database)', () => {
  const fixtures = new ConsultationFixtures('lifecycle-test');
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let scheduler: ConsultationSchedulerService;

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    scheduler = fixtures.moduleRef.get(ConsultationSchedulerService);
  });

  afterAll(() => fixtures.cleanUp());

  interface Booked {
    lawyer: TestLawyer;
    client: User;
    slug: string;
    id: number;
  }

  // A fresh lawyer and client, and a booking two days ahead.
  async function book(): Promise<Booked> {
    const lawyer = await fixtures.createLawyer();
    const client = await fixtures.createUser(Role.USER, BALANCE);
    const { slug } = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn về hợp đồng thuê nhà.',
    });
    const { id } = await dataSource.manager.findOneByOrFail(Consultation, {
      slug,
    });
    return { lawyer, client, slug, id };
  }

  // Moves the consultation in time: start `minutes` from now.
  async function startIn(id: number, minutes: number): Promise<void> {
    const startAt = new Date(Date.now() + minutes * MINUTE_MS);
    await dataSource.manager.update(Consultation, id, {
      startAt,
      endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    });
  }

  const reload = (id: number) =>
    dataSource.manager.findOneByOrFail(Consultation, { id });

  const notificationsOf = (userId: number) =>
    dataSource.manager.find(Notification, {
      where: { userId },
      order: { id: 'ASC' },
    });

  const statusEvents = (consultationId: number) =>
    dataSource.manager.find(ConsultationEvent, {
      where: { consultationId, type: ConsultationEventType.STATUS_CHANGED },
      order: { id: 'ASC' },
    });

  const due = (task: SchedulerTask, id: number) =>
    scheduler.findDue(task, new Date()).then((ids) => ids.includes(id));

  it('accepts a request once, and tells the client', async () => {
    const { lawyer, client, slug, id } = await book();

    await lifecycle.accept(lawyer.user.id, slug);
    expect(await reload(id)).toMatchObject({ status: 'confirmed' });
    await expect(lifecycle.accept(lawyer.user.id, slug)).rejects.toBeInstanceOf(
      ConflictException,
    );
    await expect(
      lifecycle.reject(lawyer.user.id, slug, null),
    ).rejects.toBeInstanceOf(ConflictException);

    expect((await notificationsOf(client.id)).map((n) => n.type)).toEqual([
      'consultation_confirmed',
    ]);
    expect(
      (await statusEvents(id)).map((event) => [
        event.metadata.to,
        event.actorId,
      ]),
    ).toEqual([
      ['requested', client.id],
      ['confirmed', lawyer.user.id],
    ]);
  });

  it('only lets the lawyer of the consultation act on it', async () => {
    const { slug } = await book();
    const other = await fixtures.createLawyer();
    await expect(lifecycle.accept(other.user.id, slug)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects a request and refunds the client in full', async () => {
    const { lawyer, client, slug, id } = await book();
    const escrow = await fixtures.systemBalance(SystemWalletCode.ESCROW);

    await lifecycle.reject(lawyer.user.id, slug, 'Tôi bận việc riêng.');

    expect(await reload(id)).toMatchObject({
      status: 'rejected',
      settlementStatus: 'refunded',
      cancelReason: 'Tôi bận việc riêng.',
    });
    expect(await fixtures.balanceOf(client.id)).toBe(BALANCE);
    expect(await fixtures.systemBalance(SystemWalletCode.ESCROW)).toBe(
      escrow - PRICE,
    );
    const [notification] = await notificationsOf(client.id);
    expect(notification).toMatchObject({
      type: 'consultation_rejected',
      data: expect.objectContaining({
        amount: PRICE,
        reason: 'Tôi bận việc riêng.',
      }) as unknown,
    });
  });

  it('lets the client cancel until the cut-off, with a refund', async () => {
    const first = await book();
    await lifecycle.cancel('client', first.client.id, first.slug, null);
    expect(await reload(first.id)).toMatchObject({
      status: 'cancelled',
      settlementStatus: 'refunded',
      cancelledById: first.client.id,
    });
    expect(await fixtures.balanceOf(first.client.id)).toBe(BALANCE);
    expect(
      (await notificationsOf(first.lawyer.user.id)).map((n) => n.type),
    ).toEqual(['consultation_requested', 'consultation_cancelled']);

    // Inside the cut-off: refused, nothing moves.
    const late = await book();
    await lifecycle.accept(late.lawyer.user.id, late.slug);
    await startIn(late.id, fixtures.settings.cancelCutoffMinutes - 1);
    await expect(
      lifecycle.cancel('client', late.client.id, late.slug, null),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(await reload(late.id)).toMatchObject({ status: 'confirmed' });
    expect(await fixtures.balanceOf(late.client.id)).toBe(BALANCE - PRICE);
  });

  it("counts a lawyer's cancellation and refunds the client", async () => {
    const { lawyer, client, slug, id } = await book();
    // A request is rejected, not cancelled.
    await expect(
      lifecycle.cancel('lawyer', lawyer.user.id, slug, 'Bận'),
    ).rejects.toBeInstanceOf(ConflictException);

    await lifecycle.accept(lawyer.user.id, slug);
    await lifecycle.cancel('lawyer', lawyer.user.id, slug, 'Tôi bị ốm.');
    expect(await reload(id)).toMatchObject({
      status: 'cancelled',
      cancelledById: lawyer.user.id,
      cancelReason: 'Tôi bị ốm.',
    });
    expect(await fixtures.balanceOf(client.id)).toBe(BALANCE);
    const profile = await dataSource.manager.findOneByOrFail(LawyerProfile, {
      id: lawyer.profile.id,
    });
    expect(profile.cancelCount).toBe(1);
    expect((await notificationsOf(client.id)).map((n) => n.type)).toEqual([
      'consultation_confirmed',
      'consultation_cancelled',
    ]);
  });

  it('expires an unanswered request after respondBy, with a refund', async () => {
    const { lawyer, client, slug, id } = await book();
    expect(await due('expire', id)).toBe(false);

    await dataSource.manager.update(Consultation, id, {
      respondBy: new Date(Date.now() - MINUTE_MS),
    });
    expect(await due('expire', id)).toBe(true);
    expect(await lifecycle.expire(id)).toBe(true);
    expect(await lifecycle.expire(id)).toBe(false);

    expect(await reload(id)).toMatchObject({
      status: 'expired',
      settlementStatus: 'refunded',
    });
    expect(await fixtures.balanceOf(client.id)).toBe(BALANCE);
    expect((await notificationsOf(client.id)).map((n) => n.type)).toEqual([
      'consultation_expired',
    ]);
    // Too late for the lawyer now.
    await expect(lifecycle.accept(lawyer.user.id, slug)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('reminds both sides once before the start, then starts the consultation', async () => {
    const { lawyer, client, slug, id } = await book();
    await lifecycle.accept(lawyer.user.id, slug);
    expect(await due('remindStart', id)).toBe(false);

    await startIn(id, fixtures.settings.reminderBeforeMinutes - 1);
    expect(await due('remindStart', id)).toBe(true);
    expect(await lifecycle.remindStart(id)).toBe(true);
    expect(await lifecycle.remindStart(id)).toBe(false);
    expect(await due('remindStart', id)).toBe(false);
    for (const userId of [client.id, lawyer.user.id]) {
      const reminders = (await notificationsOf(userId)).filter(
        (n) => n.type === NotificationType.CONSULTATION_REMINDER,
      );
      expect(reminders).toHaveLength(1);
      expect(reminders[0].data.minutes).toBe(
        fixtures.settings.reminderBeforeMinutes,
      );
    }
    // And by email, each with a link to their own side of the consultation.
    const mailed = fixtures.reminders.filter(({ mail }) =>
      mail.link.endsWith(`/${slug}`),
    );
    expect(mailed.map(({ to, mail }) => [to, mail.link])).toEqual([
      [client.email, expect.stringMatching(`/consultations/${slug}$`)],
      [
        lawyer.user.email,
        expect.stringMatching(`/lawyer/consultations/${slug}$`),
      ],
    ]);

    expect(await lifecycle.start(id)).toBe(false);
    await startIn(id, -1);
    expect(await due('start', id)).toBe(true);
    expect(await lifecycle.start(id)).toBe(true);
    expect(await reload(id)).toMatchObject({ status: 'in_progress' });
    expect((await notificationsOf(client.id)).map((n) => n.type).at(-1)).toBe(
      'consultation_started',
    );
  });

  // Both sides list a running consultation under "in progress", not
  // "upcoming" (the lawyer's tabs used to lump the two together).
  it('moves a consultation from upcoming to in progress on both sides', async () => {
    const consultations = fixtures.moduleRef.get(ConsultationService);
    const { lawyer, client, slug, id } = await book();
    await lifecycle.accept(lawyer.user.id, slug);
    const lawyerTab = async (tab: LawyerConsultationTab) =>
      (
        await consultations.findForLawyer(
          lawyer.user.id,
          Object.assign(new QueryLawyerConsultationsDto(), { tab }),
        )
      ).items.map((item) => item.slug);
    const clientTab = async (tab: ClientConsultationTab) =>
      (
        await consultations.findForClient(
          client.id,
          Object.assign(new QueryClientConsultationsDto(), { tab }),
        )
      ).items.map((item) => item.slug);

    expect(await lawyerTab(LawyerConsultationTab.UPCOMING)).toEqual([slug]);
    expect(await lawyerTab(LawyerConsultationTab.IN_PROGRESS)).toEqual([]);

    await startIn(id, -1);
    expect(await lifecycle.start(id)).toBe(true);
    expect(await lawyerTab(LawyerConsultationTab.UPCOMING)).toEqual([]);
    expect(await lawyerTab(LawyerConsultationTab.IN_PROGRESS)).toEqual([slug]);
    expect(await clientTab(ClientConsultationTab.UPCOMING)).toEqual([]);
    expect(await clientTab(ClientConsultationTab.IN_PROGRESS)).toEqual([slug]);
  });

  it('completes with the outcome, releases the earning, then settles it after the hold', async () => {
    const { lawyer, client, slug, id } = await book();
    const outcome = {
      summary: 'Đã trao đổi về quyền đơn phương chấm dứt hợp đồng thuê.',
      legalBasis: 'Điều 132 Luật Nhà ở 2014.',
      recommendations: 'Gửi văn bản yêu cầu chủ nhà bồi thường.',
    };
    // Not before it starts.
    await lifecycle.accept(lawyer.user.id, slug);
    await expect(
      lifecycle.submitSummary(lawyer.user.id, slug, outcome),
    ).rejects.toBeInstanceOf(ConflictException);

    await startIn(id, -DURATION_MINUTES - 1);
    await lifecycle.start(id);
    // The time is up, but the room stays open for the grace minutes:
    // nobody is told anything yet.
    expect(await due('roomClosed', id)).toBe(false);
    const consultations = fixtures.moduleRef.get(ConsultationService);
    // The room closed: the consultation waits for its outcome, in a tab
    // of its own, and both are told, once — the client that the outcome
    // is coming, the lawyer to send it.
    const grace = fixtures.settings.roomGraceMinutes;
    await startIn(id, -DURATION_MINUTES - grace - 1);
    expect(await due('roomClosed', id)).toBe(true);
    expect(await lifecycle.closeRoom(id)).toBe(true);
    expect(await lifecycle.closeRoom(id)).toBe(false);
    expect(await reload(id)).toMatchObject({
      status: ConsultationStatus.AWAITING_SUMMARY,
      settlementStatus: 'held',
    });
    expect((await notificationsOf(client.id)).map((n) => n.type).at(-1)).toBe(
      'consultation_ended',
    );
    const lawyerTab = async (tab: LawyerConsultationTab) =>
      (
        await consultations.findForLawyer(
          lawyer.user.id,
          Object.assign(new QueryLawyerConsultationsDto(), { tab }),
        )
      ).items.map((item) => item.slug);
    expect(await lawyerTab(LawyerConsultationTab.IN_PROGRESS)).toEqual([]);
    expect(await lawyerTab(LawyerConsultationTab.AWAITING_SUMMARY)).toEqual([
      slug,
    ]);
    const clientTab = async (tab: ClientConsultationTab) =>
      (
        await consultations.findForClient(
          client.id,
          Object.assign(new QueryClientConsultationsDto(), { tab }),
        )
      ).items.map((item) => item.slug);
    expect(await clientTab(ClientConsultationTab.AWAITING_SUMMARY)).toEqual([
      slug,
    ]);
    // Still missing an hour after the end, then a day: reminded again,
    // once each.
    expect(await due('remindSummaryHour', id)).toBe(false);
    await startIn(id, -DURATION_MINUTES - 61);
    expect(await due('remindSummaryHour', id)).toBe(true);
    expect(await due('remindSummaryDay', id)).toBe(false);
    const hour = ReminderKind.SUMMARY_HOUR;
    expect(await lifecycle.remindSummaryAgain(id, hour)).toBe(true);
    expect(await lifecycle.remindSummaryAgain(id, hour)).toBe(false);
    await startIn(id, -DURATION_MINUTES - 24 * 60 - 1);
    expect(await due('remindSummaryDay', id)).toBe(true);
    const day = ReminderKind.SUMMARY_DAY;
    expect(await lifecycle.remindSummaryAgain(id, day)).toBe(true);
    expect(await lifecycle.remindSummaryAgain(id, day)).toBe(false);
    expect(
      (await notificationsOf(lawyer.user.id)).filter(
        (n) => n.type === NotificationType.SUMMARY_REQUIRED,
      ),
    ).toHaveLength(3);

    const revenue = await fixtures.systemBalance(
      SystemWalletCode.PLATFORM_REVENUE,
    );
    await lifecycle.submitSummary(lawyer.user.id, slug, outcome);
    const completed = await reload(id);
    expect(completed).toMatchObject({
      status: 'completed',
      settlementStatus: 'released',
      ...outcome,
    });
    expect(
      completed.settleAt!.getTime() - completed.completedAt!.getTime(),
    ).toBe(fixtures.settings.earningHoldHours * 3_600_000);
    expect(await fixtures.balancesOf(lawyer.user.id)).toEqual({
      balance: 0,
      pendingBalance: completed.lawyerEarning,
    });
    expect(
      await fixtures.systemBalance(SystemWalletCode.PLATFORM_REVENUE),
    ).toBe(revenue + completed.platformFee);
    expect(await fixtures.balanceOf(client.id)).toBe(BALANCE - PRICE);
    const profile = await dataSource.manager.findOneByOrFail(LawyerProfile, {
      id: lawyer.profile.id,
    });
    expect(profile.completedCount).toBe(1);
    expect(
      (await notificationsOf(lawyer.user.id)).map((n) => n.type),
    ).toContain('summary_required');
    expect((await notificationsOf(client.id)).map((n) => n.type).at(-1)).toBe(
      'consultation_completed',
    );

    expect(await lifecycle.settle(id)).toBe(false);
    await dataSource.manager.update(Consultation, id, {
      settleAt: new Date(Date.now() - MINUTE_MS),
    });
    expect(await due('settle', id)).toBe(true);
    expect(await lifecycle.settle(id)).toBe(true);
    expect(await lifecycle.settle(id)).toBe(false);
    expect(await reload(id)).toMatchObject({ settlementStatus: 'settled' });
    expect(await fixtures.balancesOf(lawyer.user.id)).toEqual({
      balance: completed.lawyerEarning,
      pendingBalance: 0,
    });
  });

  // A consultation already a day overdue (one from before the follow-up
  // reminders) gets the day's reminder, not the hour's on top of it.
  // It also moves to awaiting_summary on the cron's first run, without a
  // second round of notifications if it was reminded already.
  it('sends only the reminder that fits how late the outcome is', async () => {
    const { lawyer, client, slug, id } = await book();
    await lifecycle.accept(lawyer.user.id, slug);
    await startIn(id, -DURATION_MINUTES - 24 * 60 - 1);
    await lifecycle.start(id);
    await dataSource.manager.insert(ConsultationEvent, {
      consultationId: id,
      type: ConsultationEventType.REMINDER_SENT,
      actorId: null,
      metadata: { kind: ReminderKind.SUMMARY },
    });
    const before = (await notificationsOf(client.id)).length;
    expect(await due('roomClosed', id)).toBe(true);
    expect(await lifecycle.closeRoom(id)).toBe(true);
    expect((await reload(id)).status).toBe(ConsultationStatus.AWAITING_SUMMARY);
    expect(await notificationsOf(client.id)).toHaveLength(before);
    expect(await due('remindSummaryHour', id)).toBe(false);
    expect(await due('remindSummaryDay', id)).toBe(true);
  });

  it('lets exactly one of two answers to a request win', async () => {
    for (let round = 0; round < 3; round += 1) {
      const { lawyer, client, slug, id } = await book();
      const results = await Promise.allSettled([
        lifecycle.accept(lawyer.user.id, slug),
        lifecycle.reject(lawyer.user.id, slug, null),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(
        results.find((r) => r.status === 'rejected')?.reason,
      ).toBeInstanceOf(ConflictException);

      const { status } = await reload(id);
      // Refunded exactly when rejected.
      expect(await fixtures.balanceOf(client.id)).toBe(
        status === ConsultationStatus.REJECTED ? BALANCE : BALANCE - PRICE,
      );
    }
  });

  it('refunds a cancellation clicked twice only once', async () => {
    const { client, slug } = await book();
    const results = await Promise.allSettled([
      lifecycle.cancel('client', client.id, slug, null),
      lifecycle.cancel('client', client.id, slug, null),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await fixtures.balanceOf(client.id)).toBe(BALANCE);
  });
});
