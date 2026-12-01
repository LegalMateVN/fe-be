import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { CallOutcome } from '../../consultation-call/enums/call.enums';

export enum MessageType {
  TEXT = 'text',
  FILE = 'file',
  // A recorded voice clip: one audio attachment carrying its length.
  VOICE = 'voice',
  SYSTEM = 'system',
  // A call that took place in the thread, written by the backend when the
  // call closes (phase2-data-model.md §4, "Cuộc gọi trong luồng tin").
  CALL = 'call',
}

// What a call message carries. The sender is the caller.
export class MessageCall {
  callId: number;
  outcome: CallOutcome;
  // How long they talked; 0 unless answered.
  durationSeconds: number;
}

// The reactions a message can get. A fixed set, like a chat app's quick
// bar: free-form emoji would make the field a second, unmoderated text
// channel beside the message itself.
export const MESSAGE_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'] as const;
export type MessageReactionEmoji = (typeof MESSAGE_REACTIONS)[number];

// Where the hint for this message currently stands.
export enum NotifyState {
  PENDING = 'pending',
  PUBLISHED = 'published',
  FAILED = 'failed',
}

// A snapshot of an attachment's metadata — objectKey points to MinIO,
// same shared bucket the AI chat's attachments use (see
// ChatAttachmentService). Kept as a snapshot so renaming or re-uploading
// a file later does not rewrite what was actually sent.
export class MessageAttachment {
  objectKey: string;
  fileName: string;
  mimeType: string;
  size: number;
  // Only on a voice clip: how long it plays, as the recorder measured it.
  durationMs?: number | null;
  // Only on a voice clip: its loudness along its length (levels 0–100),
  // drawn as the bubble's bars. Null on clips sent before it existed.
  waveform?: number[] | null;
}

// A voice clip's waveform as the client sends it: 1 to 64 levels 0–100.
export const MAX_VOICE_WAVEFORM_BARS = 64;
export const VOICE_WAVEFORM_PATTERN = /^(100|\d{1,2})(,(100|\d{1,2})){0,63}$/;

// What a reply quotes, snapshotted when it was sent so the quote reads the
// same even after the original scrolls out of the loaded page. A recalled
// original is hidden at read time (see ConsultationMessagesService.toView),
// never by rewriting this.
export class MessageReplyTo {
  messageId: string;
  senderId: number | null;
  // The first characters of what the original said.
  excerpt: string;
  hasAttachments: boolean;
  type: string;
}

// One person's reaction. At most one per person and message: reacting
// again replaces it.
export class MessageReaction {
  userId: number;
  emoji: string;
  createdAt: Date;
}

// The delivery state of this message's Agora hint, carried by the message
// itself (phase2-data-model.md §4, realtime).
//
// A similar system keeps this in a separate `chat_outbox` table and writes both rows
// in one transaction. Our Mongo runs as a single node, which has no
// multi-document transactions, so the only way the message and the intent
// to announce it can never disagree is to make them the same document:
// one insertOne is atomic on its own.
export class MessageNotify {
  // Stable across retries, so a client that receives the same hint twice
  // drops the second one.
  eventId: string;
  state: NotifyState;
  attempts: number;
  availableAt: Date;
  // Held by whichever worker is sending it right now, so two workers
  // cannot send the same hint.
  leaseId: string | null;
  leasedUntil: Date | null;
  // 'transient' | 'permanent' | 'attempts_exhausted' | 'no_recipient' —
  // a classification only. Provider errors can quote credentials, so
  // their text is never stored.
  lastErrorClass: string | null;
  // Who this hint is for, when it is not the message's recipient: a
  // reaction or a recall re-arms the hint of an existing message, and the
  // person to wake is whoever did NOT act — on a message they sent
  // themselves, that is its sender. Absent on a new message.
  targetUserId?: number | null;
}

// One message between a client and a lawyer (phase2-data-model.md §3.2).
// Lives in the same MongoDB as the AI chat messages, in its own
// collection.
//
// A thread is kept even after one side deletes their account (§7): the
// other side still needs to read back the advice, and it is the evidence
// in a dispute.
@Schema({ collection: 'consultation_messages', timestamps: true })
export class ConsultationMessage extends Document {
  // Points to the Conversations table on the Postgres side (no real FK,
  // just a numeric id) — same arrangement as ChatMessage.sessionId. No
  // index of its own: the (conversationId, _id) index below covers a
  // lookup by conversation too.
  @Prop({ required: true })
  conversationId: number;

  // The consultation this was said during. Messages are only allowed
  // while one is in progress (§4), so there is always one.
  @Prop({ required: true })
  consultationId: number;

  // null on a system message (nobody wrote it).
  @Prop({ type: Number, required: false, default: null })
  senderId: number | null;

  // Who the hint goes to, and whose unread count this message counts
  // towards. Stored rather than derived so sending a hint never has to
  // look up the thread.
  @Prop({ required: true })
  recipientId: number;

  @Prop({ required: true, enum: Object.values(MessageType) })
  type: string;

  // What the person typed. Empty on a message that is only files:
  // Mongoose counts '' as missing, so this cannot be `required` — a text
  // message is kept non-empty by the service, which refuses a blank one.
  @Prop({ type: String, default: '' })
  content: string;

  @Prop({ type: [Object], required: false, default: null })
  attachments: MessageAttachment[] | null;

  // Generated by the frontend (uuid) before sending, so pressing Send
  // twice or retrying after a dropped connection stores one message.
  // null on a system message.
  @Prop({ type: String, required: false, default: null })
  clientMessageId: string | null;

  @Prop({ type: Date, required: false, default: null })
  readAt: Date | null;

  @Prop({ type: Object, required: true })
  notify: MessageNotify;

  @Prop({ type: Object, required: false, default: null })
  replyTo: MessageReplyTo | null;

  @Prop({ type: [Object], required: false, default: [] })
  reactions: MessageReaction[];

  // Set when the sender took the message back. The content stays in the
  // document — it is the evidence in a dispute (§7) and the admin
  // transcript still reads it — but the two parties only see that it was
  // recalled.
  @Prop({ type: Date, required: false, default: null })
  recalledAt: Date | null;

  // Only on a call message.
  @Prop({ type: Object, required: false, default: null })
  call: MessageCall | null;

  // When what the parties see of this message last changed: sent, read,
  // reacted to or recalled. Not `updatedAt`, which the hint worker bumps
  // on every delivery attempt. A room that has scrolled up past the newest
  // page asks for what changed since its newest stamp, so a reaction on an
  // old message still reaches it.
  @Prop({ type: Date, required: false, default: () => new Date() })
  changedAt: Date;

  // Added by timestamps: true.
  createdAt: Date;
  updatedAt: Date;
}

export const ConsultationMessageSchema =
  SchemaFactory.createForClass(ConsultationMessage);

// Reading one thread, newest first.
ConsultationMessageSchema.index({ conversationId: 1, _id: -1 });
// A person's own messages, newest first — what /realtime/chat-sync scans.
ConsultationMessageSchema.index({ senderId: 1, _id: -1 });
ConsultationMessageSchema.index({ recipientId: 1, _id: -1 });
// What changed in a thread since a moment (the room's changedSince).
ConsultationMessageSchema.index({ conversationId: 1, changedAt: 1 });
// Unread badges.
ConsultationMessageSchema.index({ recipientId: 1, readAt: 1 });
// What the hint worker claims from. Partial so it stays small: published
// messages, which is nearly all of them, are not in it.
ConsultationMessageSchema.index(
  { 'notify.availableAt': 1, _id: 1 },
  {
    partialFilterExpression: { 'notify.state': NotifyState.PENDING },
    name: 'notify_pending_due',
  },
);
// One message per (sender, clientMessageId). Partial, because system
// messages have neither.
ConsultationMessageSchema.index(
  { senderId: 1, clientMessageId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      senderId: { $type: 'number' },
      clientMessageId: { $type: 'string' },
    },
    name: 'uq_sender_client_message',
  },
);
