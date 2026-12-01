// The chat between a client and a lawyer (phase2-data-model.md §3.2).

export type SendBlockedReason =
  | "no_active_consultation"
  // The room closed (the end time plus a few minutes) and the outcome is
  // still to come.
  | "consultation_ended"
  | "recipient_deleted"
  | "recipient_inactive";

export interface ChatParty {
  // null on a deleted account — the UI shows "Tài khoản đã xoá".
  name: string | null;
  avatarUrl: string | null;
  isDeleted: boolean;
  isActive: boolean;
}

// One file sent in the room. `url` is a short-lived link on the backend's
// own domain, minted when the thread was read.
export interface ChatAttachment {
  fileName: string;
  mimeType: string;
  size: number;
  url: string;
  // A voice clip's length; null on any other file.
  durationMs?: number | null;
  // A voice clip's loudness along its length (0–100 each); null on other
  // files and on clips sent before waveforms were kept.
  waveform?: number[] | null;
}

// The reactions a message can get (MESSAGE_REACTIONS on the backend).
export const MESSAGE_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"] as const;

export interface ChatReaction {
  emoji: string;
  mine: boolean;
}

// The message a reply quotes. `excerpt` is empty when the original was
// recalled or only carried files.
export interface ChatReplyTo {
  messageId: string;
  mine: boolean;
  excerpt: string;
  hasAttachments: boolean;
  type: string;
  recalled: boolean;
}

// How a call in the thread ended (phase2-data-model.md §4, "Cuộc gọi
// trong luồng tin"). Each side words it for itself: "missed" is "No
// answer" to the one who called.
export type CallOutcome = "answered" | "missed" | "declined";

export interface ChatCall {
  outcome: CallOutcome;
  // How long they talked; 0 unless answered.
  durationSeconds: number;
}

export interface ChatMessage {
  id: string;
  conversationSlug: string;
  consultationSlug: string | null;
  type: "text" | "file" | "voice" | "system" | "call";
  content: string;
  // null on a message that carries no file.
  attachments: ChatAttachment[] | null;
  // The backend says whose message it is, so the UI needs no account ids.
  mine: boolean;
  readAt: string | null;
  createdAt: string;
  // Absent on a message from an older backend.
  replyTo?: ChatReplyTo | null;
  reactions?: ChatReaction[];
  // The sender took it back: content and files are withheld.
  recalled?: boolean;
  // When what we see of it last changed (sent, read, reacted, recalled).
  changedAt?: string;
  // Only on a call: `mine` says who called.
  call?: ChatCall | null;
}

// ── Calls (phase2-data-model.md §4, "Gọi điện trong phiên") ──

export type CallBlockedReason =
  | "not_a_call_service"
  | "not_in_progress"
  | "calls_unavailable";

// The call the room has right now, as the backend reports it. This is how
// the other side finds out somebody is calling.
export interface ActiveCall {
  callId: number;
  startedAt: string;
  // null while it is still ringing.
  answeredAt: string | null;
  // true when we are the one calling.
  mine: boolean;
  // When ringing gives up if nobody answers.
  ringingUntil: string;
}

// What a tab needs to join the call's Agora RTC channel.
export interface CallCredential extends ActiveCall {
  roomId: string;
  appId: string;
  token: string;
  uid: number;
  expiresAt: string;
}

// The call this person has open right now, told from their side rather
// than a room's: what the ringer asks for on every page, and what tells
// it which room to send them to.
export interface CurrentCall {
  conversationSlug: string;
  consultationSlug: string;
  serviceName: string;
  otherParty: ChatParty;
  call: ActiveCall;
}

export interface ChatRoom {
  conversationSlug: string;
  otherParty: ChatParty;
  activeConsultation: {
    slug: string;
    serviceName: string;
    startAt: string;
    endAt: string;
    // When the room closes: the end time plus a few minutes of grace.
    // Between the two the room counts down; at it messages and calls stop.
    closesAt: string;
    // False while the room is open ahead of the start time.
    hasStarted: boolean;
  } | null;
  // The consultation whose room closed waiting for its outcome, when that
  // is why the composer is closed (consultation_ended).
  endedConsultation: { slug: string; serviceName: string } | null;
  canSend: boolean;
  blockedReason: SendBlockedReason | null;
  // How many minutes before the start the room opens.
  roomOpensBeforeMinutes: number;
  unreadCount: number;
  canCall: boolean;
  callBlockedReason: CallBlockedReason | null;
  activeCall: ActiveCall | null;
}

export interface ChatThread {
  conversationSlug: string;
  otherParty: ChatParty;
  lastMessage: { content: string; mine: boolean; createdAt: string } | null;
  unreadCount: number;
}

// One page of the inbox (GET /conversations/threads).
export interface ChatThreadPage {
  threads: ChatThread[];
  // Pass as `cursor` for the next page; null after the last one.
  nextCursor: string | null;
}

export interface MessagePage {
  messages: ChatMessage[];
  // Pass as `before` to load older messages; null at the top of the thread.
  nextBefore: string | null;
}

// ── Realtime (phase2-data-model.md §4, realtime) ──

export interface RealtimeSession {
  // false = no Agora account configured; the client reconciles on a timer
  // instead and chat works exactly the same, just not instantly.
  realtimeEnabled: boolean;
  pollIntervalMs: number;
  heartbeatIntervalMs: number;
}

export interface SignalingToken {
  appId: string;
  // Log in to Agora with this unchanged.
  rtmUserId: string;
  token: string;
  expiresAt: string;
  serverTime: string;
}

export interface HintVerificationKey {
  keyId: string;
  algorithm: "RS256";
  // Base64url DER SubjectPublicKeyInfo.
  publicKey: string;
}

export interface SyncedMessage {
  id: string;
  conversationSlug: string | null;
  type: string;
  content: string;
  mine: boolean;
  readAt: string | null;
  createdAt: string;
}
