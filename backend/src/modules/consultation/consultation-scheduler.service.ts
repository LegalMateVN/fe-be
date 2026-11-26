import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression, Interval } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import {
  ABSENCE_REMINDER_LEAD_MINUTES,
  roomOpenEndAfter,
} from './consultation-lifecycle.rules';
import { ConsultationLifecycleService } from './consultation-lifecycle.service';
import { Consultation } from './entities/consultation.entity';
import {
  ConsultationEventType,
  ConsultationMode,
  ConsultationStatus,
  ReminderKind,
  SettlementStatus,
} from './enums/consultation.enums';

// Per task and run; whatever is left goes in the next minute.
const BATCH = 100;
const MINUTE_MS = 60_000;
// An instant request rings for two minutes (instantResponseSeconds); a
// once-a-minute run would leave the client waiting up to a minute more for
// their refund and the "try another lawyer" step.
const INSTANT_EXPIRY_INTERVAL_MS = 10_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

export type SchedulerTask =
  | 'expire'
  | 'expireInstant'
  | 'start'
  | 'remindStart'
  | 'remindAbsentLawyer'
  | 'offerAbsenceCancel'
  | 'noShow'
  | 'roomClosed'
  | 'remindSummaryHour'
  | 'remindSummaryDay'
  | 'settle';

// The deadlines of phase2-data-model.md §7, checked every minute: no Redis,
// and a restart loses nothing since everything due is read from the
// database. The handlers refuse late actions too (§2.8), so a run that's a
// few seconds late changes nothing. Each consultation is its own
// transaction, and one failing doesn't stop the others.
@Injectable()
export class ConsultationSchedulerService {
  private readonly logger = new Logger(ConsultationSchedulerService.name);
  private isRunning = false;
  private isExpiringInstant = false;

  constructor(
    @InjectRepository(Consultation)
    private readonly consultationRepository: Repository<Consultation>,
    private readonly lifecycleService: ConsultationLifecycleService,
    private readonly platformSettingsService: PlatformSettingsService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async run(): Promise<void> {
    // A slow run (many due rows) must not overlap the next one.
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      const now = new Date();
      // In this order: a request still unanswered at its start expires
      // rather than starts, and a booking that starts gets no reminder.
      await this.runTask('expire', now, (id) =>
        this.lifecycleService.expire(id, now),
      );
      await this.runTask('start', now, (id) =>
        this.lifecycleService.start(id, now),
      );
      await this.runTask('remindStart', now, (id) =>
        this.lifecycleService.remindStart(id),
      );
      // A lawyer who has not turned up a few minutes in is warned, then
      // the client is told they may cancel (§4, "Vắng mặt").
      await this.runTask('remindAbsentLawyer', now, (id) =>
        this.lifecycleService.remindAbsentLawyer(id),
      );
      await this.runTask('offerAbsenceCancel', now, (id) =>
        this.lifecycleService.offerAbsenceCancel(id),
      );
      // Before the summary reminder: a consultation the lawyer never
      // joined is cancelled and refunded rather than chased for an
      // outcome (§4, §7).
      await this.runTask('noShow', now, (id) =>
        this.lifecycleService.cancelNoShow(id, now),
      );
      await this.runTask('roomClosed', now, (id) =>
        this.lifecycleService.closeRoom(id, now),
      );
      await this.runTask('remindSummaryHour', now, (id) =>
        this.lifecycleService.remindSummaryAgain(id, ReminderKind.SUMMARY_HOUR),
      );
      await this.runTask('remindSummaryDay', now, (id) =>
        this.lifecycleService.remindSummaryAgain(id, ReminderKind.SUMMARY_DAY),
      );
      await this.runTask('settle', now, (id) =>
        this.lifecycleService.settle(id, now),
      );
    } catch (error) {
      this.logger.error(`Consultation run failed: ${String(error)}`);
    } finally {
      this.isRunning = false;
    }
  }

  // The every-minute run expires these too; this only makes it prompt.
  @Interval(INSTANT_EXPIRY_INTERVAL_MS)
  async expireInstant(): Promise<void> {
    if (this.isExpiringInstant) return;
    this.isExpiringInstant = true;
    try {
      const now = new Date();
      await this.runTask('expireInstant', now, (id) =>
        this.lifecycleService.expire(id, now),
      );
    } catch (error) {
      this.logger.error(`Instant expiry run failed: ${String(error)}`);
    } finally {
      this.isExpiringInstant = false;
    }
  }

  // The consultations a task is due for at `now`, oldest deadline first.
  async findDue(task: SchedulerTask, now: Date): Promise<number[]> {
    const qb = this.consultationRepository
      .createQueryBuilder('consultation')
      .select('consultation.id', 'id');
    switch (task) {
      case 'expire':
        qb.where('consultation.status = :status', {
          status: ConsultationStatus.REQUESTED,
        })
          .andWhere('consultation.respondBy <= :now', { now })
          .orderBy('consultation.respondBy', 'ASC');
        break;
      case 'expireInstant':
        qb.where('consultation.status = :status', {
          status: ConsultationStatus.REQUESTED,
        })
          .andWhere('consultation.mode = :instant', {
            instant: ConsultationMode.INSTANT,
          })
          .andWhere('consultation.respondBy <= :now', { now })
          .orderBy('consultation.respondBy', 'ASC');
        break;
      case 'start':
        qb.where('consultation.status = :status', {
          status: ConsultationStatus.CONFIRMED,
        })
          .andWhere('consultation.startAt <= :now', { now })
          .orderBy('consultation.startAt', 'ASC');
        break;
      case 'remindStart': {
        const { reminderBeforeMinutes } =
          await this.platformSettingsService.get();
        qb.where('consultation.status = :status', {
          status: ConsultationStatus.CONFIRMED,
        })
          .andWhere('consultation.startAt > :now', { now })
          .andWhere('consultation.startAt <= :remindUntil', {
            remindUntil: new Date(
              now.getTime() + reminderBeforeMinutes * MINUTE_MS,
            ),
          })
          .orderBy('consultation.startAt', 'ASC');
        notReminded(qb, ReminderKind.START);
        break;
      }
      // Running, the lawyer not turned up, and `minutesIn` into it: a few
      // minutes before the client may cancel, then when they may.
      case 'remindAbsentLawyer':
      case 'offerAbsenceCancel': {
        const { noShowCancelMinutes } =
          await this.platformSettingsService.get();
        const minutesIn =
          task === 'offerAbsenceCancel'
            ? noShowCancelMinutes
            : noShowCancelMinutes -
              Math.min(ABSENCE_REMINDER_LEAD_MINUTES, noShowCancelMinutes);
        qb.where('consultation.status = :status', {
          status: ConsultationStatus.IN_PROGRESS,
        })
          .andWhere('consultation.startAt <= :startedBy', {
            startedBy: new Date(now.getTime() - minutesIn * MINUTE_MS),
          })
          .andWhere('consultation.endAt > :now', { now })
          .orderBy('consultation.startAt', 'ASC');
        neverJoined(qb);
        notReminded(
          qb,
          task === 'offerAbsenceCancel'
            ? ReminderKind.ABSENCE_CLIENT
            : ReminderKind.ABSENCE_LAWYER,
        );
        break;
      }
      case 'noShow':
        qb.where('consultation.status = :status', {
          status: ConsultationStatus.IN_PROGRESS,
        })
          .andWhere('consultation.endAt <= :now', { now })
          .orderBy('consultation.endAt', 'ASC');
        neverJoined(qb);
        break;
      // The room closes roomGraceMinutes after the end (§4, "Kết thúc"):
      // the rooms themselves go by the clock, this moves the consultation
      // to awaiting_summary and tells both sides. Those overdue from
      // before the status existed move on the first run.
      case 'roomClosed': {
        const { roomGraceMinutes } = await this.platformSettingsService.get();
        qb.where('consultation.status = :status', {
          status: ConsultationStatus.IN_PROGRESS,
        })
          .andWhere('consultation.endAt <= :closedBy', {
            closedBy: roomOpenEndAfter(now, roomGraceMinutes),
          })
          .orderBy('consultation.endAt', 'ASC');
        break;
      }
      // Only within its own day, so a consultation already a day overdue
      // (one from before these reminders existed) gets the one reminder
      // that fits rather than two at once.
      case 'remindSummaryHour':
        qb.where('consultation.status = :status', {
          status: ConsultationStatus.AWAITING_SUMMARY,
        })
          .andWhere('consultation.endAt <= :hourAgo', {
            hourAgo: new Date(now.getTime() - HOUR_MS),
          })
          .andWhere('consultation.endAt > :dayAgo', {
            dayAgo: new Date(now.getTime() - DAY_MS),
          })
          .orderBy('consultation.endAt', 'ASC');
        notReminded(qb, ReminderKind.SUMMARY_HOUR);
        break;
      case 'remindSummaryDay':
        qb.where('consultation.status = :status', {
          status: ConsultationStatus.AWAITING_SUMMARY,
        })
          .andWhere('consultation.endAt <= :dayAgo', {
            dayAgo: new Date(now.getTime() - DAY_MS),
          })
          .orderBy('consultation.endAt', 'ASC');
        notReminded(qb, ReminderKind.SUMMARY_DAY);
        break;
      case 'settle':
        qb.where('consultation.status = :status', {
          status: ConsultationStatus.COMPLETED,
        })
          .andWhere('consultation.settlementStatus = :released', {
            released: SettlementStatus.RELEASED,
          })
          .andWhere('consultation.settleAt <= :now', { now })
          .orderBy('consultation.settleAt', 'ASC');
        break;
    }
    const rows: { id: number }[] = await qb.limit(BATCH).getRawMany();
    return rows.map((row) => row.id);
  }

  private async runTask(
    task: SchedulerTask,
    now: Date,
    step: (consultationId: number) => Promise<boolean>,
  ): Promise<void> {
    let done = 0;
    for (const id of await this.findDue(task, now)) {
      try {
        if (await step(id)) done += 1;
      } catch (error) {
        this.logger.error(
          `Consultation ${task} failed for id=${id}: ${String(error)}`,
        );
      }
    }
    if (done > 0) this.logger.log(`Consultation ${task}: ${done}`);
  }
}

function notReminded(
  qb: SelectQueryBuilder<Consultation>,
  kind: ReminderKind,
): void {
  qb.andWhere(
    `NOT EXISTS (SELECT 1 FROM "ConsultationEvents" e WHERE e."consultationId" = consultation.id AND e."type" = :reminderType AND e."metadata"->>'kind' = :kind)`,
    { reminderType: ConsultationEventType.REMINDER_SENT, kind },
  );
}

// The lawyer has not turned up — no message, no call made or answered —
// since the consultation started (§4, "Vắng mặt").
function neverJoined(qb: SelectQueryBuilder<Consultation>): void {
  qb.andWhere(
    `NOT EXISTS (SELECT 1 FROM "ConsultationEvents" e WHERE e."consultationId" = consultation.id AND e."type" = :joinedType)`,
    { joinedType: ConsultationEventType.LAWYER_JOINED },
  );
}
