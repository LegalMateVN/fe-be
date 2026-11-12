import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { notificationAlert } from './push-text';
import { PushSenderService } from './push-sender.service';

// A notification older than this is not worth a push any more.
const FRESH_MS = 10 * 60 * 1000;
const BATCH = 100;
// Short ones: the lawyer has instantResponseSeconds to answer.
const URGENT = new Set<string>([NotificationType.INSTANT_REQUEST_INCOMING]);
const URGENT_TTL_MS = 5 * 60 * 1000;
const TTL_MS = 24 * 60 * 60 * 1000;

interface Claimed {
  id: number;
  userId: number;
  type: string;
  data: Record<string, unknown>;
}

// Pushes every new bell notification to the recipient's phones
// (phase2-data-model.md §4, "Push"). An outbox on Notifications.pushedAt:
// many notifications are written inside a caller's transaction, and a push
// sent before that commits could announce something that then rolled back.
// So creating one only nudges this; it claims rows that are visible (that
// is, committed) and not pushed yet, with a conditional UPDATE so two
// instances never send the same one. The interval is the safety net for a
// nudge that came too early.
@Injectable()
export class PushDispatcherService implements OnModuleDestroy {
  private readonly logger = new Logger(PushDispatcherService.name);
  private timers = new Set<NodeJS.Timeout>();
  private running = false;

  constructor(
    private readonly dataSource: DataSource,
    private readonly sender: PushSenderService,
  ) {}

  onModuleDestroy(): void {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
  }

  // Called after a notification is inserted. Twice: once for the usual
  // case, once more for a transaction that takes its time to commit.
  nudge(): void {
    if (!this.sender.isEnabled()) return;
    for (const delay of [300, 3000]) {
      const timer = setTimeout(() => {
        this.timers.delete(timer);
        void this.dispatch();
      }, delay);
      this.timers.add(timer);
    }
  }

  @Interval(30_000)
  async sweep(): Promise<void> {
    if (this.sender.isEnabled()) await this.dispatch();
  }

  async dispatch(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      for (;;) {
        const rows = await this.claim();
        if (rows.length === 0) break;
        for (const row of rows) await this.send(row);
        if (rows.length < BATCH) break;
      }
    } catch (error) {
      this.logger.warn(`Push dispatch failed: ${String(error)}`);
    } finally {
      this.running = false;
    }
  }

  private async claim(): Promise<Claimed[]> {
    const freshSince = new Date(Date.now() - FRESH_MS);
    // Too old to be news: marked without a push.
    await this.dataSource.query(
      `UPDATE "Notifications" SET "pushedAt" = now()
        WHERE "pushedAt" IS NULL AND "createdAt" < $1`,
      [freshSince],
    );
    const result: unknown = await this.dataSource.query(
      `UPDATE "Notifications" SET "pushedAt" = now()
        WHERE "id" IN (
          SELECT "id" FROM "Notifications"
           WHERE "pushedAt" IS NULL
           ORDER BY "id"
           LIMIT ${BATCH}
           FOR UPDATE SKIP LOCKED)
        RETURNING "id", "userId", "type", "data"`,
    );
    // node-postgres answers an UPDATE ... RETURNING with [rows, count].
    const rows =
      Array.isArray(result) && Array.isArray(result[0]) ? result[0] : result;
    return rows as Claimed[];
  }

  private async send(row: Claimed): Promise<void> {
    const urgent = URGENT.has(row.type);
    await this.sender.sendToUser(row.userId, {
      data: {
        kind: 'notification',
        notificationId: String(row.id),
        type: row.type,
        data: JSON.stringify(row.data ?? {}),
      },
      alert: (language) => notificationAlert(row.type, language),
      ttlMs: urgent ? URGENT_TTL_MS : TTL_MS,
      urgent,
    });
  }
}
