import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { DataSource, EntityManager, IsNull, Repository } from 'typeorm';
import { t } from '../../i18n/messages';
import { Consultation } from '../consultation/entities/consultation.entity';
import {
  ConsultationEvent,
  ConsultationEventMetadata,
} from '../consultation/entities/consultation-event.entity';
import { ConsultationEventType } from '../consultation/enums/consultation.enums';
import { Conversation } from '../conversation/entities/conversation.entity';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { PushSenderService } from '../push/push-sender.service';
import { incomingCallAlert } from '../push/push-text';
import { AgoraService } from '../realtime/agora/agora.service';
import { CallMessageService } from './call-message.service';
import { HintPublisherService } from '../realtime/hint-publisher.service';
import { User } from '../user/entities/user.entity';
import { isRoomOpen } from '../consultation/consultation-lifecycle.rules';
import {
  CallBlockedReason,
  callDurationSeconds,
  callOutcome,
  endReasonFor,
  findCallBlock,
  isMissedCall,
  ringingExpiresAt,
  uidFor,
} from './consultation-call.rules';
import { ConsultationCallSession } from './entities/consultation-call-session.entity';
import { CallEndReason } from './enums/call.enums';

// Who is asking, as the controllers know it.
export interface CallViewer {
  userId: number;
  isLawyer: boolean;
}

// The call the room currently has, as both sides see it.
export interface ActiveCall {
  callId: number;
  startedAt: Date;
  // Null while it is still ringing.
  answeredAt: Date | null;
  // True when the viewer is the one who called, so the frontend shows
  // "đang gọi…" rather than an incoming call.
  mine: boolean;
  // When ringing stops if nobody answers — the caller's own timer, and
  // what the sweep enforces.
  ringingUntil: Date;
}

// Everything a tab needs to join the Agora RTC channel.
export interface CallCredential extends ActiveCall {
  roomId: string;
  appId: string;
  token: string;
  uid: number;
  expiresAt: Date;
}

// An open call together with the consultation it belongs to, for callers
// that started from the person rather than from a room.
export interface CurrentCall {
  consultation: Consultation & { lawyerProfile: LawyerProfile };
  call: ActiveCall;
}

// What the chat room shows about calling.
export interface CallRoomState {
  canCall: boolean;
  callBlockedReason: CallBlockedReason | null;
  activeCall: ActiveCall | null;
}

type LoadedConsultation = Consultation & { lawyerProfile: LawyerProfile };

// The calls made inside a consultation (phase2-data-model.md §4, "Gọi
// điện trong phiên").
//
// Agora RTC carries the audio itself, which is the one place realtime has
// no fallback: with Agora off there is no call, while chat carries on
// over REST. The rows here are the record of what happened — who called,
// whether it was answered, how long they talked — and they never touch
// the money, which stays fixed per consultation at hire time (§6).
@Injectable()
export class ConsultationCallService {
  private readonly logger = new Logger(ConsultationCallService.name);

  constructor(
    @InjectRepository(ConsultationCallSession)
    private readonly calls: Repository<ConsultationCallSession>,
    @InjectRepository(Consultation)
    private readonly consultations: Repository<Consultation>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly agora: AgoraService,
    private readonly hintPublisher: HintPublisherService,
    private readonly notifications: NotificationService,
    private readonly push: PushSenderService,
    private readonly callMessages: CallMessageService,
    private readonly platformSettings: PlatformSettingsService,
  ) {}

  // Tokens are all we need to offer a call; sending hints needs more keys
  // (§4, realtime), and a hint that cannot be sent only costs the callee
  // a poll interval.
  callsAvailable(): boolean {
    return this.agora.isEnabled();
  }

  // What the chat room says about calling, for the consultation it is
  // already showing.
  async roomState(
    consultation: Consultation | null,
    viewerUserId: number,
  ): Promise<CallRoomState> {
    const blocked = await this.callBlock(consultation, new Date());
    return {
      canCall: blocked === null,
      callBlockedReason: blocked,
      activeCall: consultation
        ? await this.activeCall(consultation.id, viewerUserId)
        : null,
    };
  }

  // The one open call this person is in, or is being rung about, found
  // without knowing which consultation it belongs to — what the ringer
  // asks for, since a call has to reach them on whatever page they are
  // on. At most one can be open per consultation (the partial unique
  // index), and a person is in at most one consultation at a time
  // (§4, "Luồng tư vấn ngay"), so the newest open call is the call.
  async current(viewer: CallViewer): Promise<CurrentCall | null> {
    const open = await this.calls.findOne({
      where: {
        endedAt: IsNull(),
        consultation: viewer.isLawyer
          ? { lawyerProfile: { userId: viewer.userId } }
          : { userId: viewer.userId },
      },
      relations: { consultation: { lawyerProfile: true } },
      order: { id: 'DESC' },
    });
    if (!open) return null;
    return {
      consultation: open.consultation,
      call: toActiveCall(open, viewer.userId),
    };
  }

  async activeCall(
    consultationId: number,
    viewerUserId: number,
  ): Promise<ActiveCall | null> {
    const open = await this.calls.findOne({
      where: { consultationId, endedAt: IsNull() },
    });
    return open ? toActiveCall(open, viewerUserId) : null;
  }

  // Pressing call, picking up, and coming back after a reload are all
  // this one request: what it does depends on the open call the
  // consultation already has, never on what the client claims.
  async join(viewer: CallViewer, slug: string): Promise<CallCredential> {
    const consultation = await this.findForParticipantOrThrow(viewer, slug);
    const now = new Date();
    await this.assertCallable(consultation, now);

    const joined = await this.dataSource.transaction(async (manager) => {
      // Locks the consultation row so the two sides pressing call in the
      // same instant are serialized here rather than ending up as a
      // unique violation to recover from. The partial unique index on an
      // open call is still the backstop.
      await manager.getRepository(Consultation).findOne({
        where: { id: consultation.id },
        select: { id: true },
        lock: { mode: 'pessimistic_write' },
      });
      // The lawyer calling, or picking up, is them turning up (§4, "Vắng
      // mặt") — even when the client never answers.
      if (viewer.isLawyer) {
        await this.recordLawyerPresent(manager, consultation.id, viewer.userId);
      }
      const repository = manager.getRepository(ConsultationCallSession);
      const open = await repository.findOne({
        where: { consultationId: consultation.id, endedAt: IsNull() },
      });
      if (!open) {
        const created = await repository.save(
          repository.create({
            consultationId: consultation.id,
            startedById: viewer.userId,
            startedAt: now,
          }),
        );
        await this.log(
          manager,
          consultation.id,
          ConsultationEventType.CALL_STARTED,
          viewer.userId,
        );
        return { call: created, ringOther: true, created: true };
      }
      // The caller coming back to their own ringing call, or either side
      // reloading mid-call: nothing to record, just a fresh token.
      if (open.startedById === viewer.userId || open.answeredAt) {
        return { call: open, ringOther: false, created: false };
      }
      await repository.update(
        { id: open.id, answeredAt: IsNull(), endedAt: IsNull() },
        { answeredAt: now },
      );
      open.answeredAt = now;
      await this.log(
        manager,
        consultation.id,
        ConsultationEventType.CALL_ANSWERED,
        viewer.userId,
      );
      // Tells the caller their call was picked up.
      return { call: open, ringOther: true, created: false };
    });

    if (joined.ringOther) {
      await this.ring(this.otherUserId(consultation, viewer), consultation.id);
    }
    // A phone with the app closed only learns of a call from a push.
    if (joined.created) {
      await this.pushRinging(
        consultation,
        joined.call,
        viewer.userId,
        this.otherUserId(consultation, viewer),
      );
    }
    const token = this.agora.buildRtcToken(
      joined.call.roomId,
      uidFor(viewer.isLawyer),
    );
    // Agora was on when assertCallable ran; losing it in between leaves
    // the row open for the sweep to close.
    if (!token) throw new ServiceUnavailableException(t('call.unavailable'));
    return {
      ...toActiveCall(joined.call, viewer.userId),
      roomId: joined.call.roomId,
      appId: this.agora.appId(),
      token: token.token,
      uid: token.uid,
      expiresAt: token.expiresAt,
    };
  }

  // Hanging up, refusing, or giving up: one request, and the reason is
  // worked out here rather than sent by the client. Silent when there is
  // nothing open, so a second press (or a press racing the sweep) is
  // harmless.
  async end(viewer: CallViewer, slug: string): Promise<void> {
    const consultation = await this.findForParticipantOrThrow(viewer, slug);
    const now = new Date();
    const ended = await this.dataSource.transaction(async (manager) => {
      const open = await manager
        .getRepository(ConsultationCallSession)
        .findOne({
          where: { consultationId: consultation.id, endedAt: IsNull() },
        });
      if (!open) return null;
      const reason = endReasonFor({
        answered: open.answeredAt !== null,
        endedByCaller: open.startedById === viewer.userId,
      });
      const closed = await this.close(
        manager,
        consultation,
        open,
        reason,
        now,
        viewer.userId,
      );
      return closed ? { call: open, reason } : null;
    });
    if (ended !== null) {
      // Into the thread first, so the sync the ring below sets off already
      // finds it.
      await this.recordInThread(consultation, ended.call, ended.reason, now);
      // Drops the other side's call card without waiting for their poll.
      await this.ring(this.otherUserId(consultation, viewer), consultation.id);
      await this.pushEnded(
        this.otherUserId(consultation, viewer),
        ended.call.id,
      );
    }
  }

  // Calls left open by a closed tab or a crash (phase2-data-model.md §4,
  // "Gọi điện trong phiên"): nobody picked up in time, or the
  // consultation itself is over. Each call is its own transaction and one
  // failure does not stop the others.
  async sweep(now = new Date()): Promise<void> {
    const open = await this.calls.find({
      where: { endedAt: IsNull() },
      relations: { consultation: { lawyerProfile: true } },
    });
    if (open.length === 0) return;
    const { roomGraceMinutes } = await this.platformSettings.get();
    for (const call of open) {
      const reason = this.staleReason(call, now, roomGraceMinutes);
      if (!reason) continue;
      try {
        const consultation = call.consultation as LoadedConsultation;
        const closed = await this.dataSource.transaction((manager) =>
          this.close(manager, consultation, call, reason, now, null),
        );
        if (!closed) continue;
        await this.recordInThread(consultation, call, reason, now);
        await this.ring(consultation.userId, consultation.id);
        await this.ring(consultation.lawyerProfile.userId, consultation.id);
        await this.pushEnded(consultation.userId, call.id);
        await this.pushEnded(consultation.lawyerProfile.userId, call.id);
      } catch (error) {
        this.logger.warn(
          `Could not close stale call id=${call.id}: ${String(error)}`,
        );
      }
    }
  }

  // Why this open call should be closed, or null while it is a call that
  // is really happening. A call ends with its room, `roomGraceMinutes`
  // after the consultation's end (§4, "Kết thúc"), even mid-sentence: the
  // two of them were told it was coming.
  private staleReason(
    call: ConsultationCallSession,
    now: Date,
    roomGraceMinutes: number,
  ): CallEndReason | null {
    if (!call.answeredAt && ringingExpiresAt(call.startedAt) <= now) {
      return CallEndReason.NO_ANSWER;
    }
    if (
      !call.consultation ||
      !isRoomOpen(call.consultation, now, roomGraceMinutes)
    ) {
      return CallEndReason.SESSION_ENDED;
    }
    return null;
  }

  // The one write that ends a call, guarded on the call still being open
  // so a person and the cron cannot both close it. `endedById` is null
  // when the cron did it, same convention as ConsultationEvents.actorId.
  private async close(
    manager: EntityManager,
    consultation: Consultation,
    call: ConsultationCallSession,
    reason: CallEndReason,
    now: Date,
    endedById: number | null,
  ): Promise<boolean> {
    const durationSeconds = callDurationSeconds(call.answeredAt, now);
    const result = await manager
      .getRepository(ConsultationCallSession)
      .update(
        { id: call.id, endedAt: IsNull() },
        { endedAt: now, endedById, endReason: reason, durationSeconds },
      );
    if (!result.affected) return false;
    await this.log(
      manager,
      consultation.id,
      ConsultationEventType.CALL_ENDED,
      endedById,
      { endReason: reason, durationSeconds },
    );
    if (isMissedCall(reason)) {
      await this.notifyMissed(manager, consultation, call);
    }
    return true;
  }

  // The closed call as a line of the chat thread (CallMessageService).
  private async recordInThread(
    consultation: Consultation,
    call: ConsultationCallSession,
    reason: CallEndReason,
    endedAt: Date,
  ): Promise<void> {
    if (!consultation.conversationId) return;
    const lawyerUserId = await this.lawyerUserId(
      this.dataSource.manager,
      consultation,
    );
    await this.callMessages.record({
      callId: call.id,
      conversationId: consultation.conversationId,
      consultationId: consultation.id,
      callerId: call.startedById,
      calleeId:
        call.startedById === consultation.userId
          ? lawyerUserId
          : consultation.userId,
      outcome: callOutcome(call.answeredAt !== null, reason),
      durationSeconds: callDurationSeconds(call.answeredAt, endedAt),
      endedAt,
    });
  }

  // A bell for the side that never picked up, so a missed call survives
  // leaving the room.
  private async notifyMissed(
    manager: EntityManager,
    consultation: Consultation,
    call: ConsultationCallSession,
  ): Promise<void> {
    const lawyerUserId = await this.lawyerUserId(manager, consultation);
    const calleeId =
      call.startedById === consultation.userId
        ? lawyerUserId
        : consultation.userId;
    const caller = await manager.getRepository(User).findOne({
      where: { id: call.startedById },
      select: ['id', 'name'],
    });
    await this.notifications.create(
      calleeId,
      NotificationType.CALL_MISSED,
      {
        // The bell opens the room, where calling back lives; read here
        // rather than from a relation so every path into close() carries
        // it (the controller's and the sweep's loads differ).
        conversationSlug: await this.conversationSlug(manager, consultation),
        consultationSlug: consultation.slug,
        serviceName: consultation.serviceName,
        name: caller?.name ?? null,
      },
      manager,
    );
  }

  // Null only for a consultation that never got a thread, which cannot
  // have had a call either — the notification then falls back to the
  // consultation page like the rows written before this field.
  private async conversationSlug(
    manager: EntityManager,
    consultation: Consultation,
  ): Promise<string | null> {
    if (consultation.conversation) return consultation.conversation.slug;
    if (!consultation.conversationId) return null;
    const conversation = await manager.getRepository(Conversation).findOne({
      where: { id: consultation.conversationId },
      select: ['id', 'slug'],
    });
    return conversation?.slug ?? null;
  }

  private async lawyerUserId(
    manager: EntityManager,
    consultation: Consultation,
  ): Promise<number> {
    const loaded = consultation as Partial<LoadedConsultation>;
    if (loaded.lawyerProfile) return loaded.lawyerProfile.userId;
    const profile = await manager.getRepository(LawyerProfile).findOneOrFail({
      where: { id: consultation.lawyerProfileId },
      select: ['id', 'userId'],
    });
    return profile.userId;
  }

  // lawyer_joined, once per consultation: what the no-show check and the
  // client's "the lawyer has not turned up" look for. The chat writes the
  // same event for the lawyer's first message.
  private async recordLawyerPresent(
    manager: EntityManager,
    consultationId: number,
    lawyerUserId: number,
  ): Promise<void> {
    const events = manager.getRepository(ConsultationEvent);
    const already = await events.findOne({
      where: { consultationId, type: ConsultationEventType.LAWYER_JOINED },
      select: { id: true },
    });
    if (already) return;
    await events.insert({
      consultationId,
      type: ConsultationEventType.LAWYER_JOINED,
      actorId: lawyerUserId,
      metadata: {},
    });
  }

  private async log(
    manager: EntityManager,
    consultationId: number,
    type: ConsultationEventType,
    actorId: number | null,
    metadata: ConsultationEventMetadata = {},
  ): Promise<void> {
    await manager
      .getRepository(ConsultationEvent)
      .insert({ consultationId, type, actorId, metadata });
  }

  // Best-effort, like the instant request's ring (§4, "Luồng tư vấn
  // ngay"): a hint only means "ask the backend again", and the room polls
  // anyway, so a failure here costs a little time, never the call.
  private async ring(userId: number, consultationId: number): Promise<void> {
    try {
      await this.hintPublisher.publish(randomUUID(), userId);
    } catch (error) {
      this.logger.warn(
        `Could not ring user id=${userId} about the call of consultation id=${consultationId}: ${String(error)}`,
      );
    }
  }

  // The call screen of a phone whose app is closed (phase2-data-model.md
  // §4, "Push"): who calls, about what, and until when it rings. Best
  // effort like the hint; the bell's call_missed is the fallback.
  private async pushRinging(
    consultation: LoadedConsultation,
    call: ConsultationCallSession,
    callerId: number,
    calleeId: number,
  ): Promise<void> {
    if (!this.push.isEnabled()) return;
    try {
      const [caller, conversationSlug] = await Promise.all([
        this.users.findOne({
          where: { id: callerId },
          select: { id: true, name: true },
        }),
        this.conversationSlug(this.dataSource.manager, consultation),
      ]);
      if (!conversationSlug) return;
      const ringingUntil = ringingExpiresAt(call.startedAt);
      await this.push.sendToUser(calleeId, {
        data: {
          kind: 'call',
          event: 'ringing',
          callId: String(call.id),
          conversationSlug,
          consultationSlug: consultation.slug,
          serviceName: consultation.serviceName ?? '',
          name: caller?.name ?? '',
          ringingUntil: ringingUntil.toISOString(),
        },
        alert: incomingCallAlert,
        ttlMs: Math.max(1000, ringingUntil.getTime() - Date.now()),
        urgent: true,
      });
    } catch (error) {
      this.logger.warn(
        `Could not push the call of consultation id=${consultation.id}: ${String(error)}`,
      );
    }
  }

  // Takes the ringing screen down on a phone that showed one.
  private async pushEnded(userId: number, callId: number): Promise<void> {
    if (!this.push.isEnabled()) return;
    try {
      await this.push.sendToUser(userId, {
        data: { kind: 'call', event: 'ended', callId: String(callId) },
        ttlMs: 60_000,
        urgent: true,
      });
    } catch (error) {
      this.logger.warn(
        `Could not push the end of call id=${callId}: ${String(error)}`,
      );
    }
  }

  private otherUserId(
    consultation: LoadedConsultation,
    viewer: CallViewer,
  ): number {
    return viewer.isLawyer
      ? consultation.userId
      : consultation.lawyerProfile.userId;
  }

  private async callBlock(
    consultation: Consultation | null,
    now: Date,
  ): Promise<CallBlockedReason | null> {
    const { roomGraceMinutes } = await this.platformSettings.get();
    return findCallBlock(
      consultation,
      this.callsAvailable(),
      now,
      roomGraceMinutes,
    );
  }

  private async assertCallable(
    consultation: LoadedConsultation,
    now: Date,
  ): Promise<void> {
    const blocked = await this.callBlock(consultation, now);
    if (!blocked) return;
    if (blocked === 'calls_unavailable') {
      throw new ServiceUnavailableException(t('call.unavailable'));
    }
    if (blocked === 'not_a_call_service') {
      throw new BadRequestException(t('call.notACallService'));
    }
    throw new ConflictException(t('call.notInProgress'));
  }

  // A lawyer reaches a consultation through their own profile, never
  // through an id from the client; anyone else gets the same 404 as a
  // slug that does not exist.
  private async findForParticipantOrThrow(
    viewer: CallViewer,
    slug: string,
  ): Promise<LoadedConsultation> {
    const consultation = await this.consultations.findOne({
      where: viewer.isLawyer
        ? { slug, lawyerProfile: { userId: viewer.userId } }
        : { slug, userId: viewer.userId },
      relations: { lawyerProfile: true },
    });
    if (!consultation) {
      throw new NotFoundException(t('consultation.notFound'));
    }
    return consultation;
  }
}

function toActiveCall(
  call: ConsultationCallSession,
  viewerUserId: number,
): ActiveCall {
  return {
    callId: call.id,
    startedAt: call.startedAt,
    answeredAt: call.answeredAt,
    mine: call.startedById === viewerUserId,
    ringingUntil: ringingExpiresAt(call.startedAt),
  };
}
