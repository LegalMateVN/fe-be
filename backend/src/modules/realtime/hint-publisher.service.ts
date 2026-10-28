import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../user/entities/user.entity';
import { AgoraService } from './agora/agora.service';
import { HintSignerService } from './agora/hint-signer.service';
import {
  SignalingPublishError,
  SignalingRestClient,
} from './agora/signaling-rest.client';
import { RealtimeDeviceService } from './realtime-device.service';

export interface HintPublishResult {
  // Nothing more to do for this event.
  done: boolean;
  // Only meaningful when done is false: true = never going to work.
  permanent: boolean;
}

// Sends one signed "come and sync" hint to every open tab of one account
// (phase2-data-model.md §4, realtime).
//
// "Sent" means Agora accepted it, never that the recipient saw it, so the
// client reconciles over REST regardless. A retry reuses the event id, so
// a client that got both copies drops the second.
@Injectable()
export class HintPublisherService {
  private readonly logger = new Logger(HintPublisherService.name);

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly agora: AgoraService,
    private readonly signer: HintSignerService,
    private readonly rest: SignalingRestClient,
    private readonly devices: RealtimeDeviceService,
  ) {}

  // Whether a hint can be sent at all. False (no Agora account, no
  // RESTful key, no signing key) leaves the queue alone and the clients
  // on their polling fallback.
  isAvailable(): boolean {
    return (
      this.agora.isEnabled() &&
      this.signer.isConfigured() &&
      this.rest.isConfigured()
    );
  }

  async publish(
    eventId: string,
    recipientUserId: number,
  ): Promise<HintPublishResult> {
    if (!this.isAvailable()) return { done: false, permanent: false };
    // The recipient is whoever the backend stored, never a client-supplied
    // id — and it is re-checked here, because the account may have been
    // deleted or blocked since the message was written.
    const recipient = await this.users.findOne({
      where: { id: recipientUserId },
      select: ['id', 'isActive'],
    });
    if (!recipient || !recipient.isActive) {
      return { done: false, permanent: true };
    }
    const identities = await this.devices.identitiesFor(recipientUserId);
    // Unlike a similar system, no open tab counts as finished rather than as a failed
    // delivery: a hint is only a nudge, and someone who is not looking
    // will reconcile when they next open the app. Retrying it for minutes
    // would park every message to an offline person in `failed`.
    if (identities.length === 0) return { done: true, permanent: false };

    let failed = false;
    let retryable = false;
    for (const identity of identities) {
      const hint = this.signer.sign(eventId, identity);
      if (!hint) {
        // The signing key went away mid-flight; nothing to retry.
        return { done: false, permanent: true };
      }
      try {
        await this.rest.sendPeerMessage(identity, JSON.stringify(hint));
      } catch (error) {
        failed = true;
        if (!(error instanceof SignalingPublishError) || !error.permanent) {
          retryable = true;
        }
      }
    }
    if (failed) {
      this.logger.warn(
        `Hint ${eventId} reached only part of ${identities.length} device(s)`,
      );
      return { done: false, permanent: !retryable };
    }
    return { done: true, permanent: false };
  }
}
