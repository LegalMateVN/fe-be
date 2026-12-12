import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { t } from 'src/i18n/messages';
import {
  DataSource,
  EntityManager,
  FindOptionsWhere,
  In,
  LessThan,
  MoreThan,
  ObjectLiteral,
} from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { LawyerAvailability } from '../lawyer/entities/lawyer-availability.entity';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { isExclusionViolation } from '../lawyer/lawyer.mapper';
import { MailService } from '../mail/mail.service';
import { NotificationData } from '../notification/entities/notification.entity';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { UserVoucherService } from '../promotion/user-voucher.service';
import { User } from '../user/entities/user.entity';
import { WalletService } from '../wallet/wallet.service';
import { InvoiceService } from '../invoice/invoice.service';
import {
  ABSENCE_REMINDER_LEAD_MINUTES,
  CancelActor,
  canCancelForAbsence,
  cancelDeadline,
  canRespond,
  canSubmitSummary,
  findCancelViolation,
  instantEnd,
  isAwaitingOutcome,
  roomOpenEndAfter,
  settleAtFor,
  windowWithdrawal,
} from './consultation-lifecycle.rules';
import { SubmitSummaryDto } from './dto/consultation-action.dto';
import { ConsultationEvent } from './entities/consultation-event.entity';
import { Consultation, paidAmountOf } from './entities/consultation.entity';
import {
  ConsultationEventType,
  ConsultationMode,
  ConsultationStatus,
  LIVE_CONSULTATION_STATUSES,
  ReminderKind,
  SettlementStatus,
} from './enums/consultation.enums';

const {
  REQUESTED,
  CONFIRMED,
  IN_PROGRESS,
  AWAITING_SUMMARY,
  REJECTED,
  EXPIRED,
  CANCELLED,
} = ConsultationStatus;
const MINUTE_MS = 60_000;

// A consultation with both people, deleted accounts included (their
// consultations are kept, phase2-data-model.md §7).
export type LoadedConsultation = Consultation & {
  user: User;
  lawyerProfile: LawyerProfile & { user: User };
};

interface ExtraCondition {
  sql: string;
  params: ObjectLiteral;
}

// Everything that happens to a consultation after it's booked
// (phase2-data-model.md §4, §6): the lawyer's answer, cancelling, the
// outcome that completes it, and the steps the cron takes
// (ConsultationSchedulerService). Each step changes the status with a
// conditional UPDATE — only from the status it was loaded in — and moves
// the money, logs the event and notifies in the same transaction, so a
// click racing the cron (or a second click) changes nothing twice.
@Injectable()
export class ConsultationLifecycleService {
  private readonly logger = new Logger(ConsultationLifecycleService.name);

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly walletService: WalletService,
    private readonly invoiceService: InvoiceService,
    private readonly notificationService: NotificationService,
    private readonly platformSettingsService: PlatformSettingsService,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
    private readonly userVoucherService: UserVoucherService,
  ) {}

  // ── The lawyer ─────────────────────────────────────────────────────────

  async accept(lawyerUserId: number, slug: string): Promise<void> {
    const consultation = await this.findForLawyerOrThrow(lawyerUserId, slug);
    const now = new Date();
    if (!canRespond(consultation, now)) {
      throw new ConflictException(t('consultation.cannotRespond'));
    }
    if (consultation.mode === ConsultationMode.INSTANT) {
      return this.acceptInstant(consultation, lawyerUserId, now);
    }
    await this.dataSource.transaction(async (manager) => {
      await this.moveOrThrow(
        manager,
        consultation,
        CONFIRMED,
        lawyerUserId,
        {},
        {
          sql: '"respondBy" > :now',
          params: { now },
        },
      );
      await this.notify(
        manager,
        consultation.userId,
        NotificationType.CONSULTATION_CONFIRMED,
        consultation,
        consultation.lawyerProfile.user,
      );
    });
  }

  // An instant request starts the moment it's accepted (§4): its time
  // moves to [now, now + duration], which the time constraints check again
  // — a booking of the lawyer's may begin inside the new span.
  private async acceptInstant(
    consultation: LoadedConsultation,
    lawyerUserId: number,
    now: Date,
  ): Promise<void> {
    const endAt = instantEnd(consultation, now);
    try {
      await this.dataSource.transaction(async (manager) => {
        await this.moveOrThrow(
          manager,
          consultation,
          IN_PROGRESS,
          lawyerUserId,
          { startAt: now, endAt },
          { sql: '"respondBy" > :now', params: { now } },
        );
        await this.notify(
          manager,
          consultation.userId,
          NotificationType.CONSULTATION_STARTED,
          { ...consultation, startAt: now },
          consultation.lawyerProfile.user,
        );
      });
    } catch (error) {
      if (
        isExclusionViolation(error, 'EX_Consultations_lawyer_time') ||
        isExclusionViolation(error, 'EX_Consultations_user_time')
      ) {
        throw new ConflictException(t('consultation.instantScheduleConflict'));
      }
      throw error;
    }
  }

  // The reason (optional) is shown to the client; it's kept in cancelReason
  // like a cancellation's.
  async reject(
    lawyerUserId: number,
    slug: string,
    reason: string | null,
  ): Promise<void> {
    const consultation = await this.findForLawyerOrThrow(lawyerUserId, slug);
    const now = new Date();
    if (!canRespond(consultation, now)) {
      throw new ConflictException(t('consultation.cannotRespond'));
    }
    await this.dataSource.transaction((manager) =>
      this.rejectIn(manager, consultation, lawyerUserId, reason, now),
    );
  }

  // Completes the consultation: the earning goes to the lawyer's pending
  // balance until the dispute window (earningHoldHours) has passed.
  async submitSummary(
    lawyerUserId: number,
    slug: string,
    dto: SubmitSummaryDto,
  ): Promise<void> {
    const consultation = await this.findForLawyerOrThrow(lawyerUserId, slug);
    if (!canSubmitSummary(consultation)) {
      throw new ConflictException(t('consultation.cannotSubmitSummary'));
    }
    const settings = await this.platformSettingsService.get();
    const now = new Date();
    await this.dataSource.transaction(async (manager) => {
      // The cron may be moving it to awaiting_summary as the lawyer
      // presses send: the lock makes one wait for the other, and the
      // outcome then completes it from whichever of the two it is in.
      const current = await manager.findOne(Consultation, {
        where: { id: consultation.id },
        select: { id: true, status: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!current || !canSubmitSummary(current)) {
        throw new ConflictException(t('consultation.statusChanged'));
      }
      consultation.status = current.status;
      await this.moveOrThrow(
        manager,
        consultation,
        ConsultationStatus.COMPLETED,
        lawyerUserId,
        {
          summary: dto.summary,
          legalBasis: dto.legalBasis,
          recommendations: dto.recommendations,
          summarySubmittedAt: now,
          completedAt: now,
          settlementStatus: SettlementStatus.RELEASED,
          settleAt: settleAtFor(now, settings.earningHoldHours),
        },
      );
      await manager.insert(ConsultationEvent, {
        consultationId: consultation.id,
        type: ConsultationEventType.SUMMARY_SUBMITTED,
        actorId: lawyerUserId,
      });
      await this.walletService.releaseConsultation(manager, {
        consultationId: consultation.id,
        lawyerUserId,
        lawyerEarning: consultation.lawyerEarning,
        platformFee: consultation.platformFee,
      });
      // The service has been provided: the client's VAT invoice.
      await this.invoiceService.issueForConsultation(manager, consultation.id);
      await manager.increment(
        LawyerProfile,
        { id: consultation.lawyerProfileId },
        'completedCount',
        1,
      );
      await this.notify(
        manager,
        consultation.userId,
        NotificationType.CONSULTATION_COMPLETED,
        consultation,
        consultation.lawyerProfile.user,
      );
    });
  }

  // ── Either side ────────────────────────────────────────────────────────

  // Full refund either way. A lawyer's cancellation counts in their
  // cancelCount for the admins.
  async cancel(
    actor: CancelActor,
    userId: number,
    slug: string,
    reason: string | null,
  ): Promise<void> {
    const consultation =
      actor === 'client'
        ? await this.findForClientOrThrow(userId, slug)
        : await this.findForLawyerOrThrow(userId, slug);
    const { cancelCutoffMinutes } = await this.platformSettingsService.get();
    const now = new Date();
    const violation = findCancelViolation(
      consultation,
      actor,
      now,
      cancelCutoffMinutes,
    );
    if (violation === 'status') {
      throw new ConflictException(t('consultation.cannotCancel'));
    }
    if (violation === 'cutoff') {
      throw new BadRequestException(
        t('consultation.cancelCutoff', { minutes: cancelCutoffMinutes }),
      );
    }

    await this.dataSource.transaction((manager) =>
      this.cancelIn(
        manager,
        consultation,
        actor,
        userId,
        reason,
        now,
        cancelCutoffMinutes,
      ),
    );
  }

  // ── Closing an open window (LawyerAvailabilityService.forceRemove) ─────

  // Takes back every live booking inside a window the lawyer is closing
  // (phase2-data-model.md §3.1), in the caller's transaction — which holds
  // the window's row lock, so nothing new is booked into it meanwhile.
  // Each goes exactly as if the lawyer had acted on it alone: a request is
  // rejected, an accepted booking cancelled and counted in cancelCount, the
  // client refunded in full and told the reason. One that can no longer be
  // taken back (windowWithdrawal) fails the whole close and nothing
  // changes. Returns how many were taken back.
  async withdrawFromWindow(
    manager: EntityManager,
    lawyerUserId: number,
    window: Pick<LawyerAvailability, 'lawyerProfileId' | 'startAt' | 'endAt'>,
    reason: string,
  ): Promise<number> {
    const { cancelCutoffMinutes } = await this.platformSettingsService.get();
    const now = new Date();
    const consultations: LoadedConsultation[] = await manager.find(
      Consultation,
      {
        where: {
          lawyerProfileId: window.lawyerProfileId,
          mode: ConsultationMode.SCHEDULED,
          status: In(LIVE_CONSULTATION_STATUSES),
          startAt: LessThan(window.endAt),
          endAt: MoreThan(window.startAt),
        },
        relations: { user: true, lawyerProfile: { user: true } },
        withDeleted: true,
        order: { startAt: 'ASC' },
      },
    );
    const withdrawals = consultations.map((consultation) =>
      windowWithdrawal(consultation, now, cancelCutoffMinutes),
    );
    if (withdrawals.includes(null)) {
      throw new ConflictException(t('lawyer.availabilityLocked'));
    }
    for (const [index, consultation] of consultations.entries()) {
      if (withdrawals[index] === 'reject') {
        await this.rejectIn(manager, consultation, lawyerUserId, reason, now);
      } else {
        await this.cancelIn(
          manager,
          consultation,
          'lawyer',
          lawyerUserId,
          reason,
          now,
          cancelCutoffMinutes,
        );
      }
    }
    return consultations.length;
  }

  // ── The cron (ConsultationSchedulerService) ────────────────────────────
  //
  // Each returns whether it did anything: false when the consultation moved
  // on in the meantime (the user acted first, or another run got there).

  // Nobody answered by respondBy: full refund.
  async expire(consultationId: number, now = new Date()): Promise<boolean> {
    const consultation = await this.load({ id: consultationId });
    if (consultation?.status !== REQUESTED) return false;
    return this.dataSource.transaction(async (manager) => {
      const moved = await this.move(
        manager,
        consultation,
        EXPIRED,
        null,
        { settlementStatus: SettlementStatus.REFUNDED },
        { sql: '"respondBy" <= :now', params: { now } },
      );
      if (!moved) return false;
      await this.refund(manager, consultation);
      await this.notify(
        manager,
        consultation.userId,
        NotificationType.CONSULTATION_EXPIRED,
        consultation,
        consultation.lawyerProfile.user,
        { amount: paidAmountOf(consultation) },
      );
      return true;
    });
  }

  // ── Admins ─────────────────────────────────────────────────────────────

  // The time is up, the lawyer opened the room but never sent the outcome,
  // and an admin who has read the conversation decides the client gets
  // their money back (phase2-data-model.md §7). A lawyer who never joined
  // is cancelled by the noShow run on its own, so this is the case left
  // for a person. The reason is required: it is shown to both sides and
  // is the record of the decision.
  async cancelByAdmin(
    adminId: number,
    slug: string,
    reason: string,
  ): Promise<void> {
    const consultation = await this.load({ slug });
    if (!consultation) {
      throw new NotFoundException(t('consultation.notFound'));
    }
    const now = new Date();
    if (!isAwaitingOutcome(consultation, now)) {
      throw new ConflictException(t('consultation.adminCancelNotAllowed'));
    }
    await this.dataSource.transaction(async (manager) => {
      await this.moveOrThrow(
        manager,
        consultation,
        CANCELLED,
        adminId,
        {
          settlementStatus: SettlementStatus.REFUNDED,
          cancelledById: adminId,
          cancelReason: reason,
        },
        { sql: '"endAt" < :now', params: { now } },
      );
      await this.refund(manager, consultation);
      await this.notify(
        manager,
        consultation.userId,
        NotificationType.CONSULTATION_CANCELLED,
        consultation,
        consultation.lawyerProfile.user,
        { amount: paidAmountOf(consultation), reason, byAdmin: 1 },
      );
      await this.notify(
        manager,
        consultation.lawyerProfile.userId,
        NotificationType.CONSULTATION_CANCELLED,
        consultation,
        consultation.user,
        { reason, byAdmin: 1 },
      );
    });
    this.logger.log(
      `Admin id=${adminId} cancelled overdue consultation id=${consultation.id} with a refund`,
    );
  }

  // §4: the booked time ran out and the lawyer never opened the chat
  // room, so the client gets everything back and it counts against the
  // lawyer. The client failing to turn up does not void the consultation
  // — the lawyer was there.
  //
  // lawyer_joined is written the first time the lawyer opens the room
  // (ConsultationMessagesService.open), which is why this check only
  // became possible in step 6.
  async cancelNoShow(
    consultationId: number,
    now = new Date(),
  ): Promise<boolean> {
    const consultation = await this.load({ id: consultationId });
    if (consultation?.status !== IN_PROGRESS) return false;
    return this.dataSource.transaction(async (manager) => {
      if (await this.lawyerTurnedUp(manager, consultationId)) return false;
      return this.cancelNoShowIn(manager, consultation, null, {
        sql: '"endAt" <= :now',
        params: { now },
      });
    });
  }

  // The client giving up on a lawyer who has not turned up
  // noShowCancelMinutes in (§4, "Vắng mặt"): the same as the no-show run
  // at the end, only sooner — a full refund, and it counts against the
  // lawyer. The row is locked so a message or call from the lawyer at the
  // same moment cannot slip in between the check and the cancel.
  async cancelForAbsence(clientId: number, slug: string): Promise<void> {
    const consultation = await this.findForClientOrThrow(clientId, slug);
    const { noShowCancelMinutes } = await this.platformSettingsService.get();
    const now = new Date();
    await this.dataSource.transaction(async (manager) => {
      const current = await manager.findOne(Consultation, {
        where: { id: consultation.id },
        select: { id: true, status: true, startAt: true },
        lock: { mode: 'pessimistic_write' },
      });
      const present = await this.lawyerTurnedUp(manager, consultation.id);
      if (
        !current ||
        !canCancelForAbsence(current, present, now, noShowCancelMinutes)
      ) {
        throw new ConflictException(
          t('consultation.cannotCancelForAbsence', {
            minutes: noShowCancelMinutes,
          }),
        );
      }
      consultation.status = current.status;
      const cancelled = await this.cancelNoShowIn(
        manager,
        consultation,
        clientId,
      );
      if (!cancelled) {
        throw new ConflictException(t('consultation.statusChanged'));
      }
    });
  }

  // The lawyer has sent a message, or made or answered a call, since the
  // start (lawyer_joined, §4 "Vắng mặt").
  private async lawyerTurnedUp(
    manager: EntityManager,
    consultationId: number,
  ): Promise<boolean> {
    return manager.getRepository(ConsultationEvent).exists({
      where: { consultationId, type: ConsultationEventType.LAWYER_JOINED },
    });
  }

  // A no-show's writes: cancelled with nobody as the canceller (which is
  // how the views tell a no-show from a cancellation), everything back to
  // the client, one more no-show on the lawyer's record, and both told.
  // `actorId` is the client who gave up waiting, or null for the cron.
  private async cancelNoShowIn(
    manager: EntityManager,
    consultation: LoadedConsultation,
    actorId: number | null,
    extra?: ExtraCondition,
  ): Promise<boolean> {
    const moved = await this.move(
      manager,
      consultation,
      CANCELLED,
      actorId,
      { settlementStatus: SettlementStatus.REFUNDED },
      extra,
    );
    if (!moved) return false;
    await this.refund(manager, consultation);
    await manager.increment(
      LawyerProfile,
      { id: consultation.lawyerProfileId },
      'noShowCount',
      1,
    );
    // noShow lets the frontend word it as "the lawyer did not turn up"
    // rather than a plain cancellation. The client is told what came
    // back, like every other refund.
    await this.notify(
      manager,
      consultation.userId,
      NotificationType.CONSULTATION_CANCELLED,
      consultation,
      consultation.lawyerProfile.user,
      { amount: paidAmountOf(consultation), reason: null, noShow: 1 },
    );
    await this.notify(
      manager,
      consultation.lawyerProfile.userId,
      NotificationType.CONSULTATION_CANCELLED,
      consultation,
      consultation.user,
      { reason: null, noShow: 1 },
    );
    return true;
  }

  async start(consultationId: number, now = new Date()): Promise<boolean> {
    const consultation = await this.load({ id: consultationId });
    if (consultation?.status !== CONFIRMED) return false;
    return this.dataSource.transaction(async (manager) => {
      const moved = await this.move(
        manager,
        consultation,
        IN_PROGRESS,
        null,
        {},
        {
          sql: '"startAt" <= :now',
          params: { now },
        },
      );
      if (!moved) return false;
      await this.notifyBoth(
        manager,
        NotificationType.CONSULTATION_STARTED,
        consultation,
      );
      return true;
    });
  }

  // reminderBeforeMinutes ahead of an accepted booking, to both sides, in
  // the app and by email. The reminder_sent event is what keeps the next
  // run from sending it again.
  async remindStart(consultationId: number): Promise<boolean> {
    const { reminderBeforeMinutes } = await this.platformSettingsService.get();
    const sent = await this.remindOnce(
      consultationId,
      CONFIRMED,
      ReminderKind.START,
      async (manager, consultation) => {
        await this.notifyBoth(
          manager,
          NotificationType.CONSULTATION_REMINDER,
          consultation,
          { minutes: reminderBeforeMinutes },
        );
      },
    );
    if (sent) await this.emailReminder(sent, reminderBeforeMinutes);
    return sent !== null;
  }

  // The room closed (roomGraceMinutes after the end, §4 "Kết thúc") and
  // the lawyer hasn't sent the outcome: the consultation moves to
  // awaiting_summary, and both are told it is over — the client that the
  // outcome is on its way, the lawyer to send it. The money stays held
  // until they do. A lawyer who never joined was already dealt with at
  // the end (cancelNoShow).
  //
  // Told once: a consultation already reminded before this status existed
  // moves without a second round of notifications.
  async closeRoom(consultationId: number, now = new Date()): Promise<boolean> {
    const consultation = await this.load({ id: consultationId });
    if (consultation?.status !== IN_PROGRESS) return false;
    const { roomGraceMinutes } = await this.platformSettingsService.get();
    return this.dataSource.transaction(async (manager) => {
      const moved = await this.move(
        manager,
        consultation,
        AWAITING_SUMMARY,
        null,
        {},
        {
          sql: '"endAt" <= :closedBy',
          params: { closedBy: roomOpenEndAfter(now, roomGraceMinutes) },
        },
      );
      if (!moved) return false;
      const reminded = await manager
        .getRepository(ConsultationEvent)
        .createQueryBuilder('event')
        .where('event.consultationId = :consultationId', { consultationId })
        .andWhere('event.type = :type', {
          type: ConsultationEventType.REMINDER_SENT,
        })
        .andWhere(`event.metadata->>'kind' = :kind`, {
          kind: ReminderKind.SUMMARY,
        })
        .getExists();
      if (reminded) return true;
      await manager.insert(ConsultationEvent, {
        consultationId,
        type: ConsultationEventType.REMINDER_SENT,
        actorId: null,
        metadata: { kind: ReminderKind.SUMMARY },
      });
      await this.notify(
        manager,
        consultation.userId,
        NotificationType.CONSULTATION_ENDED,
        consultation,
        consultation.lawyerProfile.user,
      );
      await this.notify(
        manager,
        consultation.lawyerProfile.userId,
        NotificationType.SUMMARY_REQUIRED,
        consultation,
        consultation.user,
      );
      return true;
    });
  }

  // The lawyer has not turned up a few minutes before the client may
  // cancel (§4, "Vắng mặt"): warned once, with how long is left.
  async remindAbsentLawyer(consultationId: number): Promise<boolean> {
    const sent = await this.remindOnce(
      consultationId,
      IN_PROGRESS,
      ReminderKind.ABSENCE_LAWYER,
      async (manager, consultation) => {
        if (await this.lawyerTurnedUp(manager, consultationId)) return;
        const { noShowCancelMinutes } =
          await this.platformSettingsService.get();
        await this.notify(
          manager,
          consultation.lawyerProfile.userId,
          NotificationType.CONSULTATION_ABSENCE_REMINDER,
          consultation,
          consultation.user,
          {
            minutes: Math.min(
              ABSENCE_REMINDER_LEAD_MINUTES,
              noShowCancelMinutes,
            ),
          },
        );
      },
    );
    return sent !== null;
  }

  // Still absent noShowCancelMinutes in: the client is told, once, that
  // they may cancel with a full refund (cancelForAbsence).
  async offerAbsenceCancel(consultationId: number): Promise<boolean> {
    const sent = await this.remindOnce(
      consultationId,
      IN_PROGRESS,
      ReminderKind.ABSENCE_CLIENT,
      async (manager, consultation) => {
        if (await this.lawyerTurnedUp(manager, consultationId)) return;
        await this.notify(
          manager,
          consultation.userId,
          NotificationType.CONSULTATION_ABSENCE_CANCELLABLE,
          consultation,
          consultation.lawyerProfile.user,
        );
      },
    );
    return sent !== null;
  }

  // The outcome is still missing an hour, then a day, after the end: the
  // lawyer is reminded again, once per kind.
  async remindSummaryAgain(
    consultationId: number,
    kind: ReminderKind.SUMMARY_HOUR | ReminderKind.SUMMARY_DAY,
  ): Promise<boolean> {
    const sent = await this.remindOnce(
      consultationId,
      AWAITING_SUMMARY,
      kind,
      (manager, consultation) =>
        this.notify(
          manager,
          consultation.lawyerProfile.userId,
          NotificationType.SUMMARY_REQUIRED,
          consultation,
          consultation.user,
        ),
    );
    return sent !== null;
  }

  // The dispute window passed: the earning becomes withdrawable. A disputed
  // consultation is no longer `completed`, so it's never settled here.
  async settle(consultationId: number, now = new Date()): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      const { affected } = await manager
        .createQueryBuilder()
        .update(Consultation)
        .set({ settlementStatus: SettlementStatus.SETTLED })
        .where('id = :consultationId', { consultationId })
        .andWhere('status = :completed', {
          completed: ConsultationStatus.COMPLETED,
        })
        .andWhere('"settlementStatus" = :released', {
          released: SettlementStatus.RELEASED,
        })
        .andWhere('"settleAt" <= :now', { now })
        .execute();
      if (!affected) return false;
      const consultation = await manager.findOneOrFail(Consultation, {
        where: { id: consultationId },
        relations: { lawyerProfile: true },
      });
      await this.walletService.settleEarning(manager, {
        consultationId,
        lawyerUserId: consultation.lawyerProfile.userId,
        amount: consultation.lawyerEarning,
      });
      return true;
    });
  }

  // ── Helpers ────────────────────────────────────────────────────────────

  // Moves the consultation on from the status it was loaded in. The WHERE
  // on that status (plus `extra`, the step's time condition) is what makes
  // concurrent steps safe; false when it had already moved on.
  private async move(
    manager: EntityManager,
    consultation: Consultation,
    to: ConsultationStatus,
    actorId: number | null,
    set: QueryDeepPartialEntity<Consultation>,
    extra?: ExtraCondition | null,
  ): Promise<boolean> {
    const query = manager
      .createQueryBuilder()
      .update(Consultation)
      .set({ ...set, status: to, statusChangedAt: () => 'now()' })
      .where('id = :id', { id: consultation.id })
      .andWhere('status = :from', { from: consultation.status });
    if (extra) query.andWhere(extra.sql, extra.params);
    const { affected } = await query.execute();
    if (!affected) return false;
    await manager.insert(ConsultationEvent, {
      consultationId: consultation.id,
      type: ConsultationEventType.STATUS_CHANGED,
      actorId,
      metadata: { from: consultation.status, to },
    });
    return true;
  }

  // For the users' actions: someone else (or the cron) changed it first.
  private async moveOrThrow(
    ...args: Parameters<ConsultationLifecycleService['move']>
  ): Promise<void> {
    if (!(await this.move(...args))) {
      throw new ConflictException(t('consultation.statusChanged'));
    }
  }

  // The writes of reject() and cancel(), in the caller's transaction so
  // withdrawFromWindow can run several in one.
  private async rejectIn(
    manager: EntityManager,
    consultation: LoadedConsultation,
    lawyerUserId: number,
    reason: string | null,
    now: Date,
  ): Promise<void> {
    await this.moveOrThrow(
      manager,
      consultation,
      REJECTED,
      lawyerUserId,
      { settlementStatus: SettlementStatus.REFUNDED, cancelReason: reason },
      { sql: '"respondBy" > :now', params: { now } },
    );
    await this.refund(manager, consultation);
    await this.notify(
      manager,
      consultation.userId,
      NotificationType.CONSULTATION_REJECTED,
      consultation,
      consultation.lawyerProfile.user,
      { amount: paidAmountOf(consultation), reason },
    );
  }

  private async cancelIn(
    manager: EntityManager,
    consultation: LoadedConsultation,
    actor: CancelActor,
    userId: number,
    reason: string | null,
    now: Date,
    cancelCutoffMinutes: number,
  ): Promise<void> {
    await this.moveOrThrow(
      manager,
      consultation,
      CANCELLED,
      userId,
      {
        settlementStatus: SettlementStatus.REFUNDED,
        cancelledById: userId,
        cancelReason: reason,
      },
      // The cut-off again, in the UPDATE: an instant request has none.
      cancelDeadline(consultation, cancelCutoffMinutes) && {
        sql: '"startAt" >= :earliestStart',
        params: {
          earliestStart: new Date(
            now.getTime() + cancelCutoffMinutes * MINUTE_MS,
          ),
        },
      },
    );
    await this.refund(manager, consultation);
    if (actor === 'lawyer') {
      await manager.increment(
        LawyerProfile,
        { id: consultation.lawyerProfileId },
        'cancelCount',
        1,
      );
      await this.notify(
        manager,
        consultation.userId,
        NotificationType.CONSULTATION_CANCELLED,
        consultation,
        consultation.lawyerProfile.user,
        { amount: paidAmountOf(consultation), reason },
      );
    } else {
      await this.notify(
        manager,
        consultation.lawyerProfile.userId,
        NotificationType.CONSULTATION_CANCELLED,
        consultation,
        consultation.user,
        { reason },
      );
    }
  }

  // The client gets back what they paid; with a voucher, the fund gets
  // back its part and the client the voucher (accountant-voucher.md § B2).
  private async refund(
    manager: EntityManager,
    consultation: Consultation,
  ): Promise<void> {
    await this.walletService.refundConsultation(manager, {
      consultationId: consultation.id,
      userId: consultation.userId,
      amount: paidAmountOf(consultation),
      subsidy: consultation.discountAmount,
    });
    await this.userVoucherService.giveBack(manager, {
      consultationId: consultation.id,
      userVoucherId: consultation.userVoucherId,
      discountAmount: consultation.discountAmount,
    });
  }

  // Locks the row so two runs can't both see "not reminded yet".
  private async remindOnce(
    consultationId: number,
    status: ConsultationStatus,
    kind: ReminderKind,
    send: (
      manager: EntityManager,
      consultation: LoadedConsultation,
    ) => Promise<void>,
  ): Promise<LoadedConsultation | null> {
    return this.dataSource.transaction(async (manager) => {
      const locked = await manager
        .getRepository(Consultation)
        .createQueryBuilder('consultation')
        .setLock('pessimistic_write')
        .where('consultation.id = :consultationId', { consultationId })
        .andWhere('consultation.status = :status', { status })
        .getOne();
      if (!locked) return null;
      const alreadySent = await manager
        .getRepository(ConsultationEvent)
        .createQueryBuilder('event')
        .where('event.consultationId = :consultationId', { consultationId })
        .andWhere('event.type = :type', {
          type: ConsultationEventType.REMINDER_SENT,
        })
        .andWhere(`event.metadata->>'kind' = :kind`, { kind })
        .getExists();
      if (alreadySent) return null;

      const consultation = await this.load({ id: consultationId }, manager);
      if (!consultation) return null;
      await manager.insert(ConsultationEvent, {
        consultationId,
        type: ConsultationEventType.REMINDER_SENT,
        actorId: null,
        metadata: { kind },
      });
      await send(manager, consultation);
      return consultation;
    });
  }

  // After the commit, and best effort: a mail server problem must not undo
  // or repeat the in-app reminder.
  private async emailReminder(
    consultation: LoadedConsultation,
    minutes: number,
  ): Promise<void> {
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3001';
    const client = consultation.user;
    const lawyer = consultation.lawyerProfile.user;
    const recipients = [
      { to: client, counterpart: lawyer, path: '/consultations' },
      { to: lawyer, counterpart: client, path: '/lawyer/consultations' },
    ];
    for (const { to, counterpart, path } of recipients) {
      // Deleted accounts no longer have a real address.
      if (to.deletedAt) continue;
      try {
        await this.mailService.sendConsultationReminder(to.email, {
          recipientName: to.name,
          counterpartName: counterpart.name,
          serviceName: consultation.serviceName,
          startAt: consultation.startAt,
          minutes,
          link: `${frontendUrl}${path}/${consultation.slug}`,
        });
      } catch (error) {
        this.logger.error(
          `Reminder email for consultation id=${consultation.id} to user id=${to.id} failed: ${String(error)}`,
        );
      }
    }
  }

  private notify(
    manager: EntityManager,
    recipientId: number,
    type: NotificationType,
    consultation: Consultation,
    counterpart: User,
    extra: NotificationData = {},
  ): Promise<void> {
    return this.notificationService.create(
      recipientId,
      type,
      {
        consultationSlug: consultation.slug,
        serviceName: consultation.serviceName,
        startAt: consultation.startAt.toISOString(),
        name: counterpart.name,
        ...extra,
      },
      manager,
    );
  }

  private async notifyBoth(
    manager: EntityManager,
    type: NotificationType,
    consultation: LoadedConsultation,
    extra: NotificationData = {},
  ): Promise<void> {
    const lawyer = consultation.lawyerProfile.user;
    await this.notify(
      manager,
      consultation.userId,
      type,
      consultation,
      lawyer,
      extra,
    );
    await this.notify(
      manager,
      lawyer.id,
      type,
      consultation,
      consultation.user,
      extra,
    );
  }

  private async load(
    where: FindOptionsWhere<Consultation>,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<LoadedConsultation | null> {
    return manager.findOne(Consultation, {
      where,
      relations: { user: true, lawyerProfile: { user: true } },
      withDeleted: true,
    });
  }

  private async findForClientOrThrow(
    clientId: number,
    slug: string,
  ): Promise<LoadedConsultation> {
    const consultation = await this.load({ slug, userId: clientId });
    if (!consultation) {
      throw new NotFoundException(t('consultation.notFound'));
    }
    return consultation;
  }

  private async findForLawyerOrThrow(
    lawyerUserId: number,
    slug: string,
  ): Promise<LoadedConsultation> {
    const consultation = await this.load({
      slug,
      lawyerProfile: { userId: lawyerUserId },
    });
    if (!consultation) {
      throw new NotFoundException(t('consultation.notFound'));
    }
    return consultation;
  }
}
