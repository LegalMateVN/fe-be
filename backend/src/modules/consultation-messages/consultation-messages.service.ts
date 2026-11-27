import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { InjectRepository } from '@nestjs/typeorm';
import { Model, Types } from 'mongoose';
import { In, LessThanOrEqual, MoreThan, Repository } from 'typeorm';
import { fixMulterFilenameEncoding } from 'src/common/multer-filename.util';
import { t } from '../../i18n/messages';
import {
  roomClosesAt,
  roomOpenEndAfter,
} from '../consultation/consultation-lifecycle.rules';
import { Consultation } from '../consultation/entities/consultation.entity';
import { ConsultationEvent } from '../consultation/entities/consultation-event.entity';
import {
  ConsultationEventType,
  ConsultationStatus,
} from '../consultation/enums/consultation.enums';
import {
  ActiveCall,
  ConsultationCallService,
} from '../consultation-call/consultation-call.service';
import { CallBlockedReason } from '../consultation-call/consultation-call.rules';
import { CallOutcome } from '../consultation-call/enums/call.enums';
import {
  ConversationParty,
  ConversationService,
  decodeConversationCursor,
  encodeConversationCursor,
} from '../conversation/conversation.service';
import { Conversation } from '../conversation/entities/conversation.entity';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { User } from '../user/entities/user.entity';
import { ConsultationAttachmentService } from './consultation-attachment.service';
import { MessageNotifyService } from './message-notify.service';
import { previewOfAttachments, previewOfCall } from './message-preview';
import {
  ConsultationMessage,
  MESSAGE_REACTIONS,
  MessageAttachment,
  MessageReplyTo,
  MessageType,
  VOICE_WAVEFORM_PATTERN,
} from './schemas/consultation-message.schema';

const MAX_CONTENT_LENGTH = 4000;
// One message may carry a handful of files, like the AI chat's composer.
export const MAX_ATTACHMENTS_PER_MESSAGE = 5;
const DEFAULT_PAGE = 50;
// How long after sending a message can still be taken back. Long enough
// to catch a message sent to the wrong thread the next morning, short
// enough that advice given in a consultation cannot quietly disappear
// from the client's side weeks later.
export const RECALL_WINDOW_HOURS = 24;
// How much of the original a reply quotes.
const REPLY_EXCERPT_LENGTH = 160;
const MAX_PAGE = 100;
// Threads per page of the web inbox: more than a tall screen shows, so the
// first page fills the column and the next loads as it scrolls.
export const INBOX_PAGE_SIZE = 20;
export const MAX_INBOX_PAGE = 50;

// A call in the thread is written by the backend to record that the call
// happened, not said by anyone: it cannot be replied to, reacted to or
// unsent.
function isCall(message: ConsultationMessage): boolean {
  return message.type === (MessageType.CALL as string);
}

// Duplicate key on (senderId, clientMessageId): the same Send arrived
// twice.
const MONGO_DUPLICATE_KEY = 11000;

// Who is asking, as the controllers know it.
export interface MessageViewer {
  userId: number;
  isLawyer: boolean;
}

// What the frontend needs to show one file: never the objectKey, only a
// short-lived URL on our own domain.
export interface MessageAttachmentView {
  fileName: string;
  mimeType: string;
  size: number;
  url: string;
  // A voice clip's length; null on any other file.
  durationMs: number | null;
  // A voice clip's loudness along its length (levels 0–100); null on any
  // other file and on clips recorded before waveforms were kept.
  waveform: number[] | null;
}

// The message a reply quotes, as the viewer sees it.
export interface MessageReplyView {
  messageId: string;
  mine: boolean;
  // Empty when the original was recalled, or only carried files.
  excerpt: string;
  hasAttachments: boolean;
  type: string;
  recalled: boolean;
}

export interface MessageReactionView {
  emoji: string;
  mine: boolean;
}

// A call in the thread. `mine` on the message says who called.
export interface MessageCallView {
  outcome: CallOutcome;
  durationSeconds: number;
}

export interface MessageView {
  id: string;
  conversationSlug: string;
  consultationSlug: string | null;
  type: string;
  content: string;
  // null on a message that carries no file.
  attachments: MessageAttachmentView[] | null;
  // True when the viewer wrote it, so the frontend does not have to know
  // any account ids.
  mine: boolean;
  readAt: Date | null;
  createdAt: Date;
  replyTo: MessageReplyView | null;
  reactions: MessageReactionView[];
  // True once the sender took it back: content, files, quote and
  // reactions are all withheld.
  recalled: boolean;
  // When what the viewer sees of it last changed (see changes()).
  changedAt: Date;
  // Only on a call message.
  call: MessageCallView | null;
}

// A thread the viewer may talk in right now, and the consultation that
// makes that so.
interface OpenRoom {
  party: ConversationParty;
  consultation: Consultation;
}

// Why the composer is closed, for the frontend to word
// (phase2-data-model.md §4 and §7).
// consultation_ended: the room of the consultation closed with the
// outcome still to come (§4, "Kết thúc").
export type SendBlockedReason =
  | 'no_active_consultation'
  | 'consultation_ended'
  | 'recipient_deleted'
  | 'recipient_inactive';

// The messages of one (client, lawyer) thread, stored in MongoDB
// (phase2-data-model.md §3.2).
//
// Sending is only possible while a consultation between the two is in
// progress (§4); reading the history is always possible, because the
// lawyer has to be able to look up what was advised and it is the
// evidence in a dispute (§7).
@Injectable()
export class ConsultationMessagesService {
  private readonly logger = new Logger(ConsultationMessagesService.name);

  constructor(
    @InjectModel(ConsultationMessage.name)
    private readonly messages: Model<ConsultationMessage>,
    @InjectRepository(Consultation)
    private readonly consultations: Repository<Consultation>,
    @InjectRepository(ConsultationEvent)
    private readonly events: Repository<ConsultationEvent>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly conversations: ConversationService,
    private readonly calls: ConsultationCallService,
    private readonly attachments: ConsultationAttachmentService,
    private readonly notifications: NotificationService,
    private readonly platformSettings: PlatformSettingsService,
    private readonly configService: ConfigService,
  ) {}

  // Same shape as UserService.withAvatarUrl: a URL on the backend's own
  // domain, so MinIO needs no public domain of its own.
  private get backendPublicUrl(): string {
    return this.configService.getOrThrow<string>('BACKEND_PUBLIC_URL');
  }

  async send(
    viewer: MessageViewer,
    conversationSlug: string,
    content: string,
    clientMessageId: string,
    replyToId: string | null = null,
  ): Promise<MessageView> {
    const text = content.trim();
    if (!text) throw new BadRequestException(t('message.empty'));
    const open = await this.assertMayTalk(viewer, conversationSlug);
    return this.store(viewer, conversationSlug, open, {
      type: MessageType.TEXT,
      content: this.withinLength(text),
      attachments: null,
      clientMessageId,
      replyTo: await this.replySnapshot(open, replyToId),
    });
  }

  // A recorded voice clip (§3.2): one audio file and how long it plays.
  // Same rules as a file message — checked before anything is uploaded.
  async sendVoice(
    viewer: MessageViewer,
    conversationSlug: string,
    file: Express.Multer.File | undefined,
    durationMs: number,
    clientMessageId: string,
    replyToId: string | null = null,
    waveform: string | null = null,
  ): Promise<MessageView> {
    if (!file) throw new BadRequestException(t('validation.fileRequired'));
    const levels = parseWaveform(waveform);
    const open = await this.assertMayTalk(viewer, conversationSlug);
    const replyTo = await this.replySnapshot(open, replyToId);
    const attachment = await this.attachments.storeVoice(
      open.party.conversation.id,
      file,
      durationMs,
      levels,
    );
    return this.store(viewer, conversationSlug, open, {
      type: MessageType.VOICE,
      content: '',
      attachments: [attachment],
      clientMessageId,
      replyTo,
    });
  }

  // A file sent in the room (§3.2). The upload and the message are one
  // request: by the time the object exists the sender has already passed
  // the same check as a text message, so no file can be left behind by a
  // message that was never stored.
  //
  // `caption` is optional; without one the message reads as the file's
  // name, which is also what the inbox preview shows.
  async sendFile(
    viewer: MessageViewer,
    conversationSlug: string,
    files: Express.Multer.File[] | undefined,
    caption: string,
    clientMessageId: string,
    replyToId: string | null = null,
  ): Promise<MessageView> {
    if (!files?.length) {
      throw new BadRequestException(t('validation.fileRequired'));
    }
    if (files.length > MAX_ATTACHMENTS_PER_MESSAGE) {
      throw new BadRequestException(
        t('message.tooManyAttachments', { max: MAX_ATTACHMENTS_PER_MESSAGE }),
      );
    }
    const open = await this.assertMayTalk(viewer, conversationSlug);
    // Looked up before uploading, so a reply to a message that is not
    // there leaves no file behind.
    const replyTo = await this.replySnapshot(open, replyToId);
    // Stored one after another on purpose: the first file that fails its
    // content check stops the message, and nothing has been said yet.
    const attachments: MessageAttachment[] = [];
    for (const file of files) {
      attachments.push(
        await this.attachments.store(
          open.party.conversation.id,
          file,
          fixMulterFilenameEncoding(file.originalname ?? ''),
        ),
      );
    }
    // `content` is what the person actually typed, so a file sent with
    // nothing to say carries nothing: the thread shows the file alone,
    // the way a chat app does. The inbox makes its own preview out of the
    // attachments (previewOf) rather than storing a sentence nobody
    // wrote.
    return this.store(viewer, conversationSlug, open, {
      type: MessageType.FILE,
      content: this.withinLength(caption.trim()),
      attachments,
      clientMessageId,
      replyTo,
    });
  }

  // What a reply quotes, read from the original in the same thread. A
  // message id from another thread is "not found", not "forbidden", so the
  // answer says nothing about other people's threads.
  private async replySnapshot(
    open: OpenRoom,
    replyToId: string | null,
  ): Promise<MessageReplyTo | null> {
    if (!replyToId) return null;
    const original = await this.findInThread(
      open.party.conversation.id,
      replyToId,
      'message.replyNotFound',
    );
    if (original.recalledAt) {
      throw new BadRequestException(t('message.cannotActOnRecalled'));
    }
    if (isCall(original)) {
      throw new BadRequestException(t('message.cannotActOnCall'));
    }
    return {
      messageId: String(original._id),
      senderId: original.senderId,
      excerpt: original.content.slice(0, REPLY_EXCERPT_LENGTH),
      hasAttachments: (original.attachments?.length ?? 0) > 0,
      type: original.type,
    };
  }

  private async findInThread(
    conversationId: number,
    messageId: string,
    notFound: 'message.notFound' | 'message.replyNotFound' = 'message.notFound',
  ): Promise<ConsultationMessage> {
    const message = Types.ObjectId.isValid(messageId)
      ? await this.messages
          .findOne({ _id: new Types.ObjectId(messageId), conversationId })
          .exec()
      : null;
    if (!message) throw new NotFoundException(t(notFound));
    return message;
  }

  // One reaction per person and message (§3.2): reacting again replaces
  // it, `emoji` null takes it off. Only while the room is open, like a
  // message: once the consultation's room closes the thread is read-only
  // for both sides. The other side is woken by re-arming the message's own
  // hint, the same content-free knock a new message sends.
  async react(
    viewer: MessageViewer,
    conversationSlug: string,
    messageId: string,
    emoji: string | null,
  ): Promise<MessageView> {
    if (
      emoji !== null &&
      !(MESSAGE_REACTIONS as readonly string[]).includes(emoji)
    ) {
      throw new BadRequestException(t('message.reactionNotAllowed'));
    }
    const { party } = await this.assertMayTalk(viewer, conversationSlug);
    const message = await this.findInThread(party.conversation.id, messageId);
    if (message.recalledAt || message.type === (MessageType.SYSTEM as string)) {
      throw new BadRequestException(t('message.cannotActOnRecalled'));
    }
    if (isCall(message)) {
      throw new BadRequestException(t('message.cannotActOnCall'));
    }
    const others = (message.reactions ?? []).filter(
      (reaction) => reaction.userId !== viewer.userId,
    );
    const reactions =
      emoji === null
        ? others
        : [...others, { userId: viewer.userId, emoji, createdAt: new Date() }];
    const updated = await this.messages
      .findOneAndUpdate(
        { _id: message._id },
        {
          $set: {
            reactions,
            changedAt: new Date(),
            notify: MessageNotifyService.freshNotify(party.otherUserId),
          },
        },
        { returnDocument: 'after' },
      )
      .exec();
    return this.viewOne(updated ?? message, viewer, conversationSlug, party);
  }

  // Takes a message back (§3.2): only its sender, only within
  // RECALL_WINDOW_HOURS, and only while the room is open. The document keeps everything — it is evidence
  // (§7), and the admin transcript reads it — the two parties just stop
  // seeing it, files included.
  async recall(
    viewer: MessageViewer,
    conversationSlug: string,
    messageId: string,
  ): Promise<MessageView> {
    const { party } = await this.assertMayTalk(viewer, conversationSlug);
    const message = await this.findInThread(party.conversation.id, messageId);
    if (message.senderId !== viewer.userId) {
      throw new ForbiddenException(t('message.recallNotMine'));
    }
    // The record of a call is not something the caller said.
    if (isCall(message)) {
      throw new BadRequestException(t('message.cannotActOnCall'));
    }
    if (message.recalledAt) {
      return this.viewOne(message, viewer, conversationSlug, party);
    }
    if (
      Date.now() - message.createdAt.getTime() >
      RECALL_WINDOW_HOURS * 3_600_000
    ) {
      throw new BadRequestException(
        t('message.recallExpired', { hours: RECALL_WINDOW_HOURS }),
      );
    }
    const now = new Date();
    const updated = await this.messages
      .findOneAndUpdate(
        { _id: message._id, recalledAt: null },
        {
          $set: {
            recalledAt: now,
            changedAt: now,
            notify: MessageNotifyService.freshNotify(party.otherUserId),
          },
        },
        { returnDocument: 'after' },
      )
      .exec();
    return this.viewOne(updated ?? message, viewer, conversationSlug, party);
  }

  private async viewOne(
    message: ConsultationMessage,
    viewer: MessageViewer,
    conversationSlug: string,
    party: ConversationParty,
  ): Promise<MessageView> {
    const consultation = await this.activeConsultation(party.conversation.id);
    const recalled = await this.recalledTargets([message]);
    return this.toView(
      message,
      viewer.userId,
      conversationSlug,
      consultation,
      recalled,
    );
  }

  // The originals quoted by these messages that have since been recalled:
  // a quote must not keep showing what its author took back.
  private async recalledTargets(
    rows: ConsultationMessage[],
  ): Promise<Set<string>> {
    const ids = [
      ...new Set(
        rows
          .map((row) => row.replyTo?.messageId)
          .filter((id): id is string => !!id && Types.ObjectId.isValid(id)),
      ),
    ];
    if (ids.length === 0) return new Set();
    const recalled = await this.messages
      .find(
        {
          _id: { $in: ids.map((id) => new Types.ObjectId(id)) },
          recalledAt: { $ne: null },
        },
        { _id: 1 },
      )
      .exec();
    return new Set(recalled.map((row) => String(row._id)));
  }

  // The checks every outgoing message passes, whatever it carries: the
  // thread is mine, and a consultation of ours is open right now.
  private async assertMayTalk(
    viewer: MessageViewer,
    conversationSlug: string,
  ): Promise<OpenRoom> {
    const party = await this.conversations.findForParticipant(
      conversationSlug,
      viewer.userId,
      viewer.isLawyer,
    );
    const consultation = await this.activeConsultation(party.conversation.id);
    const blocked = await this.sendBlockedReason(
      party.otherUserId,
      consultation,
      consultation ? null : await this.endedConsultation(party.conversation.id),
    );
    if (blocked) {
      throw new BadRequestException(
        t(`message.${blocked}`, {
          minutes: await this.roomOpensBeforeMinutes(),
        }),
      );
    }
    return { party, consultation: consultation! };
  }

  private withinLength(text: string): string {
    if (!text) return '';
    if (text.length > MAX_CONTENT_LENGTH) {
      throw new BadRequestException(
        t('message.tooLong', { max: MAX_CONTENT_LENGTH }),
      );
    }
    return text;
  }

  private async store(
    viewer: MessageViewer,
    conversationSlug: string,
    open: OpenRoom,
    body: {
      type: MessageType;
      content: string;
      attachments: MessageAttachment[] | null;
      clientMessageId: string;
      replyTo: MessageReplyTo | null;
    },
  ): Promise<MessageView> {
    const { party, consultation } = open;
    const now = new Date();
    let saved: ConsultationMessage;
    try {
      // One insertOne carries the message and the intent to announce it,
      // so the two can never disagree (see MessageNotify).
      saved = await this.messages.create({
        conversationId: party.conversation.id,
        consultationId: consultation.id,
        senderId: viewer.userId,
        recipientId: party.otherUserId,
        type: body.type,
        content: body.content,
        attachments: body.attachments,
        clientMessageId: body.clientMessageId,
        readAt: null,
        notify: MessageNotifyService.freshNotify(),
        replyTo: body.replyTo,
        reactions: [],
        recalledAt: null,
        changedAt: now,
      });
    } catch (error) {
      if ((error as { code?: number }).code !== MONGO_DUPLICATE_KEY)
        throw error;
      // Pressed Send twice, or retried after a dropped answer: hand back
      // the message that is already stored instead of a second one.
      const existing = await this.messages.findOne({
        senderId: viewer.userId,
        clientMessageId: body.clientMessageId,
      });
      if (!existing) throw error;
      return this.toView(
        existing,
        viewer.userId,
        conversationSlug,
        consultation,
        await this.recalledTargets([existing]),
      );
    }

    await this.conversations.touch(party.conversation.id, now);
    // A lawyer's first message once the consultation has started is them
    // turning up (§4, "Vắng mặt"): what the no-show check looks for.
    if (
      viewer.isLawyer &&
      consultation.status === ConsultationStatus.IN_PROGRESS
    ) {
      await this.recordJoin(consultation.id, viewer);
    }
    // One in-app notification per thread while it is unread, so a burst
    // of messages does not bury the bell.
    await this.notifyOnce(
      party.otherUserId,
      consultation,
      conversationSlug,
      viewer.userId,
    );
    return this.toView(
      saved,
      viewer.userId,
      conversationSlug,
      consultation,
      await this.recalledTargets([saved]),
    );
  }

  // The thread's messages, newest first. `before` is a message id to
  // continue from (scrolling up).
  async history(
    viewer: MessageViewer,
    conversationSlug: string,
    before: string | undefined,
    limit: number,
  ): Promise<{ messages: MessageView[]; nextBefore: string | null }> {
    const party = await this.conversations.findForParticipant(
      conversationSlug,
      viewer.userId,
      viewer.isLawyer,
    );
    const size = pageSize(limit);
    const filter: Record<string, unknown> = {
      conversationId: party.conversation.id,
    };
    if (before) {
      if (!Types.ObjectId.isValid(before)) {
        throw new BadRequestException(t('message.badCursor'));
      }
      filter._id = { $lt: new Types.ObjectId(before) };
    }
    const rows = await this.messages
      .find(filter)
      .sort({ _id: -1 })
      .limit(size)
      .exec();
    const consultation = await this.activeConsultation(party.conversation.id);
    const recalled = await this.recalledTargets(rows);
    return {
      messages: rows.map((row) =>
        this.toView(
          row,
          viewer.userId,
          conversationSlug,
          consultation,
          recalled,
        ),
      ),
      nextBefore:
        rows.length === size ? String(rows[rows.length - 1]._id) : null,
    };
  }

  // What changed in the thread after `since` (a changedAt the room already
  // holds), oldest change first. A room refetches only its newest page on
  // a hint; one that has scrolled up asks this as well, so a reaction or
  // a recall on a message above that page still reaches it.
  async changes(
    viewer: MessageViewer,
    conversationSlug: string,
    since: Date,
    limit: number,
  ): Promise<{ messages: MessageView[] }> {
    const party = await this.conversations.findForParticipant(
      conversationSlug,
      viewer.userId,
      viewer.isLawyer,
    );
    const rows = await this.messages
      .find({
        conversationId: party.conversation.id,
        changedAt: { $gt: since },
      })
      .sort({ changedAt: 1 })
      .limit(pageSize(limit))
      .exec();
    const consultation = await this.activeConsultation(party.conversation.id);
    const recalled = await this.recalledTargets(rows);
    return {
      messages: rows.map((row) =>
        this.toView(
          row,
          viewer.userId,
          conversationSlug,
          consultation,
          recalled,
        ),
      ),
    };
  }

  // Reading the room marks what the other side sent as read, and records
  // that the client turned up. The lawyer turns up by doing something —
  // a message (store) or a call (ConsultationCallService.join) — not by
  // looking (§4, "Vắng mặt").
  async open(viewer: MessageViewer, conversationSlug: string): Promise<void> {
    const party = await this.conversations.findForParticipant(
      conversationSlug,
      viewer.userId,
      viewer.isLawyer,
    );
    await this.messages.updateMany(
      {
        conversationId: party.conversation.id,
        recipientId: viewer.userId,
        readAt: null,
      },
      // changedAt too: the sender's "Đã xem" hangs off readAt.
      { $set: { readAt: new Date(), changedAt: new Date() } },
    );
    if (viewer.isLawyer) return;
    const consultation = await this.activeConsultation(party.conversation.id);
    // Only once the consultation really started, the same as the lawyer.
    if (consultation?.status === ConsultationStatus.IN_PROGRESS) {
      await this.recordJoin(consultation.id, viewer);
    }
  }

  // Everything this person can see, newest first — what the frontend
  // reconciles with after a hint, after reconnecting, and on a timer
  // (phase2-data-model.md §4, realtime).
  //
  // This is a read-only scan, not a watermark: a transaction can commit
  // after a page was read, which is why clients restart without a cursor
  // instead of remembering where they got to. Messages are upserted by
  // id, so seeing one twice is harmless.
  async sync(
    viewerUserId: number,
    cursor: string | undefined,
    limit: number,
  ): Promise<{ messages: SyncedMessage[]; nextCursor: string | null }> {
    const size = pageSize(limit);
    const filter: Record<string, unknown> = {
      $or: [{ senderId: viewerUserId }, { recipientId: viewerUserId }],
    };
    if (cursor) {
      // The cursor only navigates; who may read what always comes from
      // the token. A cursor minted for someone else is refused rather
      // than used.
      const decoded = decodeCursor(cursor, viewerUserId);
      if (!decoded) throw new BadRequestException(t('message.badCursor'));
      filter._id = { $lt: decoded };
    }
    const rows = await this.messages
      .find(filter)
      .sort({ _id: -1 })
      .limit(size)
      .exec();
    const slugs = await this.conversationSlugs(
      rows.map((row) => row.conversationId),
    );
    return {
      messages: rows.map((row) => ({
        id: String(row._id),
        conversationSlug: slugs.get(row.conversationId) ?? null,
        type: row.type,
        content: row.recalledAt ? '' : row.content,
        mine: row.senderId === viewerUserId,
        readAt: row.readAt,
        createdAt: row.createdAt,
      })),
      nextCursor:
        rows.length === size
          ? encodeCursor(viewerUserId, String(rows[rows.length - 1]._id))
          : null,
    };
  }

  private async conversationSlugs(
    conversationIds: number[],
  ): Promise<Map<number, string>> {
    const unique = [...new Set(conversationIds)];
    if (unique.length === 0) return new Map();
    const rows = await this.conversations.findByIds(unique);
    return new Map(rows.map((row) => [row.id, row.slug]));
  }

  // One thread's header: who the other side is, whether the composer is
  // open, and why not when it is closed.
  async room(
    viewer: MessageViewer,
    conversationSlug: string,
  ): Promise<ChatRoom> {
    const party = await this.conversations.findForParticipant(
      conversationSlug,
      viewer.userId,
      viewer.isLawyer,
    );
    const consultation = await this.activeConsultation(party.conversation.id);
    const ended = consultation
      ? null
      : await this.endedConsultation(party.conversation.id);
    const blocked = await this.sendBlockedReason(
      party.otherUserId,
      consultation,
      ended,
    );
    const { roomGraceMinutes } = await this.platformSettings.get();
    const unread = await this.unreadByConversation(viewer.userId, [
      party.conversation.id,
    ]);
    // Calling lives in its own module (§4, "Gọi điện trong phiên") but is
    // shown here: the room is the only place a call happens, and it
    // already refetches after a hint, so the callee needs no channel of
    // its own to hear the phone ring.
    const call = await this.calls.roomState(consultation, viewer.userId);
    return {
      conversationSlug,
      otherParty: await this.otherParty(party.otherUserId),
      activeConsultation: consultation
        ? {
            slug: consultation.slug,
            serviceName: consultation.serviceName,
            startAt: consultation.startAt,
            endAt: consultation.endAt,
            closesAt: roomClosesAt(consultation.endAt, roomGraceMinutes),
            hasStarted: consultation.status === ConsultationStatus.IN_PROGRESS,
          }
        : null,
      endedConsultation: ended
        ? { slug: ended.slug, serviceName: ended.serviceName }
        : null,
      canSend: blocked === null,
      blockedReason: blocked,
      roomOpensBeforeMinutes: await this.roomOpensBeforeMinutes(),
      unreadCount: unread.get(party.conversation.id) ?? 0,
      ...call,
    };
  }

  // The call this person has open right now, wherever they are on the
  // site (§4, "Gọi điện trong phiên"). The room answers this for the one
  // thread it shows; a call has to reach them on every other page too,
  // which is what this is for. Null almost always, so it is cheap to ask
  // on every sync.
  async currentCall(viewer: MessageViewer): Promise<CurrentCallView | null> {
    const open = await this.calls.current(viewer);
    if (!open) return null;
    const conversation = await this.conversations.findForPair(
      open.consultation.userId,
      open.consultation.lawyerProfileId,
    );
    // A consultation always has a thread (it is made while booking), so
    // this only guards against a hand-edited database.
    if (!conversation) return null;
    return {
      conversationSlug: conversation.slug,
      consultationSlug: open.consultation.slug,
      serviceName: open.consultation.serviceName,
      otherParty: await this.otherParty(
        viewer.isLawyer
          ? open.consultation.userId
          : open.consultation.lawyerProfile.userId,
      ),
      call: open.call,
    };
  }

  // One page of this person's threads, newest spoken first, with a
  // preview — the web's thread column and the app's inbox load more as
  // they scroll; `search` filters by the other side's name on the server,
  // so it finds threads not loaded yet.
  async inboxPage(
    viewer: MessageViewer,
    options: { cursor?: string; limit?: number; search?: string } = {},
  ): Promise<ChatThreadPage> {
    const limit = options.limit ?? INBOX_PAGE_SIZE;
    // One extra row says whether another page exists, without counting.
    const rows = await this.conversations.listWithOtherParty(
      viewer.userId,
      viewer.isLawyer,
      {
        limit: limit + 1,
        after: options.cursor
          ? decodeConversationCursor(options.cursor)
          : undefined,
        search: options.search,
      },
    );
    const page = rows.slice(0, limit);
    return {
      threads: await this.toThreads(viewer, page),
      nextCursor:
        rows.length > limit
          ? encodeConversationCursor(page[page.length - 1].conversation)
          : null,
    };
  }

  private async toThreads(
    viewer: MessageViewer,
    threads: { conversation: Conversation; otherUserId: number }[],
  ): Promise<ChatThread[]> {
    const ids = threads.map((thread) => thread.conversation.id);
    const [unread, last, parties] = await Promise.all([
      this.unreadByConversation(viewer.userId, ids),
      this.lastMessages(ids),
      this.otherParties(threads.map((thread) => thread.otherUserId)),
    ]);
    return threads.map((thread) => {
      const preview = last.get(thread.conversation.id) ?? null;
      const mine = preview?.senderId === viewer.userId;
      return {
        conversationSlug: thread.conversation.slug,
        otherParty: parties.get(thread.otherUserId) ?? partyOf(null, ''),
        lastMessage: preview
          ? {
              content: preview.recalledAt
                ? t('message.recalled')
                : preview.call
                  ? previewOfCall(preview.call, mine)
                  : previewOfAttachments(preview.content, preview.attachments),
              mine,
              createdAt: preview.createdAt,
            }
          : null,
        unreadCount: unread.get(thread.conversation.id) ?? 0,
      };
    });
  }

  // The other side of many threads in one query, rather than one per row.
  private async otherParties(
    userIds: number[],
  ): Promise<Map<number, ChatParty>> {
    if (userIds.length === 0) return new Map();
    const users = await this.users.find({
      where: { id: In([...new Set(userIds)]) },
      select: ['id', 'name', 'avatarObjectKey', 'isActive', 'deletedAt'],
      withDeleted: true,
    });
    return new Map(
      users.map((user) => [user.id, partyOf(user, this.backendPublicUrl)]),
    );
  }

  private async otherParty(userId: number): Promise<ChatParty> {
    const user = await this.users.findOne({
      where: { id: userId },
      select: ['id', 'name', 'avatarObjectKey', 'isActive', 'deletedAt'],
      withDeleted: true,
    });
    return partyOf(user, this.backendPublicUrl);
  }

  async unreadCount(viewerUserId: number): Promise<number> {
    return this.messages.countDocuments({
      recipientId: viewerUserId,
      readAt: null,
    });
  }

  // Unread per thread, for the inbox badges.
  async unreadByConversation(
    viewerUserId: number,
    conversationIds: number[],
  ): Promise<Map<number, number>> {
    if (conversationIds.length === 0) return new Map();
    const rows = await this.messages.aggregate<{
      _id: number;
      count: number;
    }>([
      {
        $match: {
          recipientId: viewerUserId,
          readAt: null,
          conversationId: { $in: conversationIds },
        },
      },
      { $group: { _id: '$conversationId', count: { $sum: 1 } } },
    ]);
    return new Map(rows.map((row) => [row._id, row.count]));
  }

  // The newest message of each thread, for the inbox preview.
  async lastMessages(
    conversationIds: number[],
  ): Promise<Map<number, ConsultationMessage>> {
    if (conversationIds.length === 0) return new Map();
    const rows = await this.messages.aggregate<{
      _id: number;
      message: ConsultationMessage;
    }>([
      { $match: { conversationId: { $in: conversationIds } } },
      { $sort: { _id: -1 } },
      { $group: { _id: '$conversationId', message: { $first: '$$ROOT' } } },
    ]);
    return new Map(rows.map((row) => [row._id, row.message]));
  }

  // Why this thread's composer is closed, or null when it is open. The
  // caller passes the live consultation it already looked up, and when
  // there is none the one whose room closed waiting for its outcome.
  async sendBlockedReason(
    otherUserId: number,
    consultation: Consultation | null,
    ended: Consultation | null = null,
  ): Promise<SendBlockedReason | null> {
    // withDeleted, because a deleted account still shows in the thread as
    // "Tài khoản đã xoá" (§7) — it must be found to be refused.
    const other = await this.users.findOne({
      where: { id: otherUserId },
      select: ['id', 'isActive', 'deletedAt'],
      withDeleted: true,
    });
    if (!other || other.deletedAt) return 'recipient_deleted';
    if (!other.isActive) return 'recipient_inactive';
    if (consultation) return null;
    return ended ? 'consultation_ended' : 'no_active_consultation';
  }

  // The consultation this thread may talk in right now: the one in
  // progress, or one that is confirmed and about to start — §1 opens the
  // room `joinEarlyMinutes` ahead, so the client can send the contract or
  // some context before the clock starts. One in progress only until its
  // room closes, `roomGraceMinutes` after the end (§4, "Kết thúc"); it
  // stays in progress until the outcome comes, but nobody talks in it.
  //
  // The EXCLUDE constraints of §3.2 keep live consultations from
  // overlapping, but back-to-back ones mean both can qualify at once (the
  // current hour, and the next one five minutes away). The one in
  // progress wins; otherwise the soonest.
  async activeConsultation(
    conversationId: number,
  ): Promise<Consultation | null> {
    const { joinEarlyMinutes, roomGraceMinutes } =
      await this.platformSettings.get();
    const now = new Date();
    const opensFrom = new Date(now.getTime() + joinEarlyMinutes * 60_000);
    const candidates = await this.consultations.find({
      where: [
        {
          conversationId,
          status: ConsultationStatus.IN_PROGRESS,
          endAt: MoreThan(roomOpenEndAfter(now, roomGraceMinutes)),
        },
        {
          conversationId,
          status: ConsultationStatus.CONFIRMED,
          startAt: LessThanOrEqual(opensFrom),
        },
      ],
      order: { startAt: 'ASC' },
    });
    return (
      candidates.find(
        (candidate) => candidate.status === ConsultationStatus.IN_PROGRESS,
      ) ??
      candidates[0] ??
      null
    );
  }

  // The consultation of this thread whose room has closed with the outcome
  // still to come — what the composer explains itself with, and where the
  // lawyer is sent to write the outcome. The latest one, should there be
  // several.
  //
  // Awaiting it, or still in progress past the closing time for the minute
  // before the cron moves it.
  async endedConsultation(
    conversationId: number,
  ): Promise<Consultation | null> {
    const { roomGraceMinutes } = await this.platformSettings.get();
    return this.consultations.findOne({
      where: [
        { conversationId, status: ConsultationStatus.AWAITING_SUMMARY },
        {
          conversationId,
          status: ConsultationStatus.IN_PROGRESS,
          endAt: LessThanOrEqual(
            roomOpenEndAfter(new Date(), roomGraceMinutes),
          ),
        },
      ],
      order: { endAt: 'DESC' },
    });
  }

  async roomOpensBeforeMinutes(): Promise<number> {
    const { joinEarlyMinutes } = await this.platformSettings.get();
    return joinEarlyMinutes;
  }

  private toView(
    message: ConsultationMessage,
    viewerUserId: number,
    conversationSlug: string,
    consultation: Consultation | null,
    recalledTargets: Set<string>,
  ): MessageView {
    const recalled = !!message.recalledAt;
    const replyTo = message.replyTo;
    return {
      id: String(message._id),
      conversationSlug,
      consultationSlug:
        consultation && consultation.id === message.consultationId
          ? consultation.slug
          : null,
      type: message.type,
      content: recalled ? '' : message.content,
      attachments: recalled
        ? null
        : this.toAttachmentViews(message.attachments),
      mine: message.senderId === viewerUserId,
      readAt: message.readAt,
      createdAt: message.createdAt,
      replyTo:
        recalled || !replyTo
          ? null
          : {
              messageId: replyTo.messageId,
              mine: replyTo.senderId === viewerUserId,
              excerpt: recalledTargets.has(replyTo.messageId)
                ? ''
                : replyTo.excerpt,
              hasAttachments: replyTo.hasAttachments,
              type: replyTo.type,
              recalled: recalledTargets.has(replyTo.messageId),
            },
      reactions: recalled
        ? []
        : (message.reactions ?? []).map((reaction) => ({
            emoji: reaction.emoji,
            mine: reaction.userId === viewerUserId,
          })),
      recalled,
      changedAt: message.changedAt ?? message.createdAt,
      call: message.call
        ? {
            outcome: message.call.outcome,
            durationSeconds: message.call.durationSeconds,
          }
        : null,
    };
  }

  // Signing happens per read, not once at send time, because the URL only
  // lasts minutes — reloading the thread mints fresh ones. Reaching here
  // at all means the viewer is a participant of the thread.
  private toAttachmentViews(
    attachments: MessageAttachment[] | null,
  ): MessageAttachmentView[] | null {
    if (!attachments?.length) return null;
    return attachments.map((attachment) => ({
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
      size: attachment.size,
      url: this.attachments.viewUrl(attachment.objectKey),
      durationMs: attachment.durationMs ?? null,
      waveform: attachment.waveform ?? null,
    }));
  }

  // Records user_joined / lawyer_joined once per consultation and side.
  private async recordJoin(
    consultationId: number,
    viewer: MessageViewer,
  ): Promise<void> {
    const type = viewer.isLawyer
      ? ConsultationEventType.LAWYER_JOINED
      : ConsultationEventType.USER_JOINED;
    const already = await this.events.findOne({
      where: { consultationId, type },
      select: ['id'],
    });
    if (already) return;
    await this.events.insert({
      consultationId,
      type,
      actorId: viewer.userId,
      metadata: {},
    });
  }

  // Only notify when the recipient has nothing unread from this thread
  // yet: the hint already wakes an open tab, and the bell is for someone
  // who is away.
  private async notifyOnce(
    recipientId: number,
    consultation: Consultation,
    conversationSlug: string,
    senderId: number,
  ): Promise<void> {
    const unread = await this.messages.countDocuments({
      conversationId: consultation.conversationId,
      recipientId,
      readAt: null,
    });
    if (unread > 1) return;
    const sender = await this.users.findOne({
      where: { id: senderId },
      select: ['id', 'name'],
    });
    await this.notifications.create(recipientId, NotificationType.NEW_MESSAGE, {
      // The bell opens the room itself, not the consultation page that
      // only links to it; consultationSlug stays for the older rows and
      // for the "about" line the text renders.
      conversationSlug,
      consultationSlug: consultation.slug,
      serviceName: consultation.serviceName,
      name: sender?.name ?? null,
    });
  }
}

export function pageSize(limit: number | undefined): number {
  if (!limit || !Number.isInteger(limit) || limit < 1) return DEFAULT_PAGE;
  return Math.min(limit, MAX_PAGE);
}

// One message as /realtime/chat-sync returns it. Deliberately thin: the
// room screen asks for the thread itself.
export interface SyncedMessage {
  id: string;
  conversationSlug: string | null;
  type: string;
  content: string;
  mine: boolean;
  readAt: Date | null;
  createdAt: Date;
}

// Opaque on purpose, and bound to its owner so it cannot be handed to
// someone else.
function encodeCursor(ownerId: number, messageId: string): string {
  return Buffer.from(`${ownerId}:${messageId}`, 'utf8').toString('base64url');
}

function decodeCursor(cursor: string, ownerId: number): Types.ObjectId | null {
  if (cursor.length > 64) return null;
  const [owner, messageId, ...rest] = Buffer.from(cursor, 'base64url')
    .toString('utf8')
    .split(':');
  if (rest.length > 0 || owner !== String(ownerId)) return null;
  if (!messageId || !Types.ObjectId.isValid(messageId)) return null;
  return new Types.ObjectId(messageId);
}

export interface ChatParty {
  // null on a deleted account.
  name: string | null;
  avatarUrl: string | null;
  isDeleted: boolean;
  isActive: boolean;
}

export interface ChatRoom {
  conversationSlug: string;
  otherParty: ChatParty;
  activeConsultation: {
    slug: string;
    serviceName: string;
    startAt: Date;
    endAt: Date;
    // When the room closes: the end plus roomGraceMinutes (§4, "Kết
    // thúc"). Between the two the frontend counts down to it; at it the
    // composer and the call close, which the next fetch of the room says.
    closesAt: Date;
    // False while the room is open ahead of the start time (§1,
    // joinEarlyMinutes), so the frontend can word it as "starting soon".
    hasStarted: boolean;
  } | null;
  // The consultation whose room closed waiting for its outcome, when that
  // is why the composer is closed (consultation_ended): the lawyer's way
  // to the outcome form, the client's "the lawyer will send it".
  endedConsultation: { slug: string; serviceName: string } | null;
  canSend: boolean;
  blockedReason: SendBlockedReason | null;
  // How many minutes before the start the room opens, for the line shown
  // when the composer is closed.
  roomOpensBeforeMinutes: number;
  unreadCount: number;
  // Calling (§4, "Gọi điện trong phiên"): whether the button works, why
  // not when it doesn't, and the call this room has right now — which is
  // how the other side learns somebody is calling.
  canCall: boolean;
  callBlockedReason: CallBlockedReason | null;
  activeCall: ActiveCall | null;
}

export interface ChatThread {
  conversationSlug: string;
  otherParty: ChatParty;
  lastMessage: { content: string; mine: boolean; createdAt: Date } | null;
  unreadCount: number;
}

export interface ChatThreadPage {
  threads: ChatThread[];
  // Pass back as `cursor` for the next page; null after the last one.
  nextCursor: string | null;
}

// A deleted account keeps its threads but not its name — the frontend
// shows "Tài khoản đã xoá" (§7). A blocked one keeps both, and only says
// it is inactive.
function partyOf(
  user: Pick<
    User,
    'name' | 'avatarObjectKey' | 'isActive' | 'deletedAt'
  > | null,
  backendPublicUrl: string,
): ChatParty {
  if (!user || user.deletedAt) {
    return { name: null, avatarUrl: null, isDeleted: true, isActive: false };
  }
  return {
    name: user.name,
    avatarUrl: user.avatarObjectKey
      ? `${backendPublicUrl}/${user.avatarObjectKey}`
      : null,
    isDeleted: false,
    isActive: user.isActive,
  };
}

// An open call, told from the person's side rather than a room's, so the
// frontend can ring on any page and know where to send them.
export interface CurrentCallView {
  conversationSlug: string;
  consultationSlug: string;
  serviceName: string;
  otherParty: ChatParty;
  call: ActiveCall;
}

// "12,40,85" → [12, 40, 85]; anything else is refused. The DTO already
// checks the shape on the HTTP path; this also guards direct callers.
export function parseWaveform(waveform: string | null): number[] | null {
  if (waveform == null || waveform === '') return null;
  if (!VOICE_WAVEFORM_PATTERN.test(waveform)) {
    throw new BadRequestException(t('message.voiceWaveformInvalid'));
  }
  return waveform.split(',').map(Number);
}
