import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { Model } from 'mongoose';
import { HintPublisherService } from '../realtime/hint-publisher.service';
import {
  ConsultationMessage,
  MessageNotify,
  NotifyState,
} from './schemas/consultation-message.schema';

// After this many tries a hint is left alone for someone to look at
// instead of being retried forever. The recipient still gets the message:
// their client reconciles on its own.
const MAX_ATTEMPTS = 8;
// How long one worker may hold a message while it sends. A worker that
// dies mid-send blocks the hint for at most this long.
const LEASE_MS = 60_000;
const INITIAL_RETRY_MS = 5_000;
const MAX_RETRY_MS = 5 * 60_000;
// Sending is one HTTP call per open tab, so a run is short.
const BATCH = 20;
const TICK_MS = 2_000;

// Hands out the pending hints and records what happened
// (phase2-data-model.md §4, realtime). Lease + attempt counting live in
// the message document, so several backend instances can run this at the
// same time without sending a hint twice.
@Injectable()
export class MessageNotifyService {
  private readonly logger = new Logger(MessageNotifyService.name);
  private isRunning = false;

  constructor(
    @InjectModel(ConsultationMessage.name)
    private readonly messages: Model<ConsultationMessage>,
    private readonly publisher: HintPublisherService,
  ) {}

  // The initial state written with a new message, inside the same
  // insertOne.
  //
  // `targetUserId` re-arms the hint of an existing message for someone
  // other than its recipient (a reaction or a recall, see MessageNotify).
  static freshNotify(targetUserId: number | null = null): MessageNotify {
    return {
      ...(targetUserId === null ? {} : { targetUserId }),
      eventId: randomUUID(),
      state: NotifyState.PENDING,
      attempts: 0,
      availableAt: new Date(),
      leaseId: null,
      leasedUntil: null,
      lastErrorClass: null,
    };
  }

  @Interval(TICK_MS)
  async tick(): Promise<void> {
    // Agora off (or not configured): leave the queue alone. The messages
    // stay pending and go out as soon as it is switched on.
    if (!this.publisher.isAvailable()) return;
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      await this.dispatch(BATCH);
    } catch (error) {
      this.logger.error(
        `Hint dispatch stopped early: ${(error as Error).message}`,
      );
    } finally {
      this.isRunning = false;
    }
  }

  async dispatch(limit: number): Promise<{
    claimed: number;
    published: number;
    failed: number;
  }> {
    const result = { claimed: 0, published: 0, failed: 0 };
    for (let i = 0; i < limit; i++) {
      // Claimed one at a time so a message waiting in line does not burn
      // its lease while the ones ahead of it are being sent.
      const claimed = await this.claim();
      if (!claimed) break;
      result.claimed++;
      const { notify } = claimed;
      const messageId = String(claimed._id);
      const outcome = await this.publisher.publish(
        notify.eventId,
        notify.targetUserId ?? claimed.recipientId,
      );
      if (outcome.done) {
        await this.markPublished(messageId, notify.leaseId!);
        result.published++;
      } else {
        await this.recordFailure(
          messageId,
          notify.leaseId!,
          notify.attempts,
          outcome.permanent,
        );
        result.failed++;
      }
    }
    return result;
  }

  // Takes the oldest due hint nobody is holding, in one atomic update.
  // Returns null when there is nothing to send.
  private async claim(): Promise<ConsultationMessage | null> {
    const now = new Date();
    const leaseId = randomUUID();
    const claimed = await this.messages.findOneAndUpdate(
      {
        'notify.state': NotifyState.PENDING,
        'notify.attempts': { $lt: MAX_ATTEMPTS },
        'notify.availableAt': { $lte: now },
        $or: [
          { 'notify.leasedUntil': null },
          { 'notify.leasedUntil': { $lte: now } },
        ],
      },
      {
        $set: {
          'notify.leaseId': leaseId,
          'notify.leasedUntil': new Date(now.getTime() + LEASE_MS),
        },
        $inc: { 'notify.attempts': 1 },
      },
      { sort: { 'notify.availableAt': 1, _id: 1 }, returnDocument: 'after' },
    );
    if (claimed) return claimed;
    // Nothing claimable: retire anything that used up its attempts, so
    // the partial index does not keep handing it back.
    await this.messages.updateMany(
      {
        'notify.state': NotifyState.PENDING,
        'notify.attempts': { $gte: MAX_ATTEMPTS },
      },
      {
        $set: {
          'notify.state': NotifyState.FAILED,
          'notify.leaseId': null,
          'notify.leasedUntil': null,
          'notify.lastErrorClass': 'attempts_exhausted',
        },
      },
    );
    return null;
  }

  // Agora accepted it — which is not the same as the recipient reading
  // it.
  private async markPublished(id: string, leaseId: string): Promise<void> {
    await this.messages.updateOne(
      {
        _id: id,
        'notify.leaseId': leaseId,
        'notify.state': NotifyState.PENDING,
      },
      {
        $set: {
          'notify.state': NotifyState.PUBLISHED,
          'notify.leaseId': null,
          'notify.leasedUntil': null,
          'notify.lastErrorClass': null,
        },
      },
    );
  }

  // A transient failure comes back later with exponential backoff; a
  // permanent one, or the last attempt, is left for an operator. Matching
  // the lease means a worker whose lease was taken over cannot overwrite
  // the newer attempt.
  private async recordFailure(
    id: string,
    leaseId: string,
    attempts: number,
    permanent: boolean,
  ): Promise<void> {
    const done = permanent || attempts >= MAX_ATTEMPTS;
    const backoff = Math.min(
      MAX_RETRY_MS,
      INITIAL_RETRY_MS * 2 ** Math.max(0, attempts - 1),
    );
    await this.messages.updateOne(
      {
        _id: id,
        'notify.leaseId': leaseId,
        'notify.state': NotifyState.PENDING,
      },
      {
        $set: {
          'notify.state': done ? NotifyState.FAILED : NotifyState.PENDING,
          'notify.availableAt': new Date(Date.now() + backoff),
          'notify.leaseId': null,
          'notify.leasedUntil': null,
          'notify.lastErrorClass': permanent
            ? 'permanent'
            : attempts >= MAX_ATTEMPTS
              ? 'attempts_exhausted'
              : 'transient',
        },
      },
    );
  }
}
