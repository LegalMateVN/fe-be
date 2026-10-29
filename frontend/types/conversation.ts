// The chat between a client and a lawyer (phase2-data-model.md §3.2).

export type SendBlockedReason =
  | "no_active_consultation"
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
}

export interface ChatMessage {
  id: string;
  conversationSlug: string;
  consultationSlug: string | null;
  type: "text" | "file" | "system";
  content: string;
  // null on a message that carries no file.
  attachments: ChatAttachment[] | null;
  // The backend says whose message it is, so the UI needs no account ids.
  mine: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface ChatRoom {
  conversationSlug: string;
  otherParty: ChatParty;
  activeConsultation: {
    slug: string;
    serviceName: string;
    startAt: string;
    endAt: string;
    // False while the room is open ahead of the start time.
    hasStarted: boolean;
  } | null;
  canSend: boolean;
  blockedReason: SendBlockedReason | null;
  // How many minutes before the start the room opens.
  roomOpensBeforeMinutes: number;
  unreadCount: number;
}

export interface ChatThread {
  conversationSlug: string;
  otherParty: ChatParty;
  lastMessage: { content: string; mine: boolean; createdAt: string } | null;
  unreadCount: number;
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
