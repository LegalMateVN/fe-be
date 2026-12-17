// Matches the ResponseStyle enum on the BE
// (backend/src/modules/thinking-level/enums/response-style.enum.ts) — a
// FIXED ENUM replacing the old promptGuidance (free text), each value
// maps directly to a dev-written prompt fragment (see
// ai/src/services/generation_service.py::STYLE_PROMPT_FRAGMENTS).
export type ResponseStyle = "neutral" | "formal" | "friendly";

// Matches the GeminiThinkingLevel enum on the BE — Gemini's own thinking
// level for the answer; null = automatic (the model decides).
export type GeminiThinkingLevel = "minimal" | "low" | "medium" | "high";

// The shape returned from GET /thinking-levels (only enabled levels) and
// GET /admin/thinking-levels (admin, including hidden ones) — matches the
// ThinkingLevel entity on the BE. The number/content of levels is admin
// CRUD-able, no longer fixed at 3 values low/medium/high.
export interface ThinkingLevelOption {
  id: number;
  key: string;
  labelVi: string;
  labelEn: string;
  // The SAFE TOTAL token cap for one turn — thinking_config on the AI
  // service side is always AUTOMATIC (no separate thinking cap enforced
  // anymore, really benchmarked).
  maxOutputTokens: number;
  // Target word count for the answer, independent of maxOutputTokens —
  // see GenerationService._build_length_guidance on the AI service side.
  targetWords: number;
  sortOrder: number;
  isDefault: boolean;
  isActive: boolean;
  // Only GET /thinking-levels (the composer) returns this field — the
  // level with the most real message uses (see
  // ThinkingLevelService.getMostUsedThinkingLevelId on the BE).
  // GET /admin/thinking-levels doesn't return it, so it's optional.
  isMostUsed?: boolean;
  // Answer style — a fixed enum, ALWAYS appended by the AI service ON TOP
  // OF the automatic length guidance, never replacing it.
  styleKey: ResponseStyle;
  // How much Gemini thinks before answering; null = automatic.
  geminiThinkingLevel: GeminiThinkingLevel | null;
}

// Matches the field names (snake_case) of the Citation schema on the AI
// service side (ai/src/schemas/ask.py) — the BE just forwards it
// verbatim, no transform.
export interface Citation {
  // The original "DOCUMENT n" block number — used to match the "[[n]]"
  // marker the AI inlines in the answer to this exact citation (see
  // chat-interface.tsx).
  index: number;
  text: string;
  content: string;
  document_title: string | null;
  article: string | null; // Article (Điều)
  clause: string | null; // Clause (Khoản)
  point: string | null; // Point (Điểm)
  source_file: string | null;
  document_id: number | null;
  score: number;
  // The page the chunk starts on (1-indexed), or null for TXT/DOCX
  // sources and documents ingested before this field existed. Only used
  // as a fallback for scanned PDFs, which have no text layer for
  // PdfCitationViewer to search — see citationHints() in
  // chat-interface.tsx and pdf-citation-viewer.tsx.
  page: number | null;
  // "web" when the AI service found nothing in the legal document store
  // and answered from a web search instead — such a citation has no
  // document_id; the FE opens `url` in a new tab and labels it as a web
  // source. Missing on messages saved before web search existed.
  source_type?: "internal" | "web";
  url?: string | null;
  // Host of `url` without "www." (e.g. "thuvienphapluat.vn").
  site?: string | null;
}

// Metadata for a file/image already uploaded to Minio via
// POST .../attachments — does NOT contain the file content, just a
// reference (objectKey) + enough info to render a preview/chip (see the
// composer in chat-interface.tsx).
export interface Attachment {
  objectKey: string;
  fileName: string;
  mimeType: string;
  size: number;
  // ONLY set client-side right at send time (a blob URL from the
  // original File, see onSubmit in chat-interface.tsx) so the user
  // message bubble shows a real image thumbnail instead of a file-name
  // chip — NEVER sent to the BE (chat-store.ts filters this field out
  // before calling the API) and never present when history is reloaded
  // from the BE (a blob URL doesn't survive a reload).
  previewUrl?: string;
}

// The result of upload+resolve (POST /chats/attachments) — runs RIGHT AT
// attach time (not waiting for Send), see ChatAttachmentService on the
// BE. extractedText is kept by the composer and sent verbatim at Send
// time, so the AI service doesn't have to download+parse/OCR it again.
// `error` does NOT block sending — it only shows a mild warning on the
// chip (fail-soft, the same philosophy as the AI service).
export interface UploadedAttachment extends Attachment {
  extractedText: string | null;
  isImage: boolean;
  error: string | null;
}

// Exactly the fields the backend's AttachmentDto accepts (see
// create-message.dto.ts::AttachmentDto) — the raw UploadedAttachment is
// NOT sent as-is at Send time: `isImage`/`error` are only used to render
// the chip in the composer, and the backend's ValidationPipe has
// forbidNonWhitelisted enabled, so an unexpected field would get a 400.
// `null` is omitted rather than sent (extractedText is optional).
export interface AttachmentPayload extends Attachment {
  extractedText?: string;
}

// State of an attachment CURRENTLY BEING COMPOSED in the composer (not
// yet sent) — lives in chat-store.ts::draftAttachments (not local
// useState in ChatInterface) so it isn't lost when switching sessions
// (see the note on chat-store.ts::drafts). `file` keeps the real JS File
// object (Zustand needs no serialization, it just lives in memory) so
// the image preview can be recovered via URL.createObjectURL after a
// remount.
export interface ComposerAttachment {
  localId: string;
  file: File;
  status: "uploading" | "ready" | "error";
  // Set when status === "ready" — the real upload+resolve result.
  result?: UploadedAttachment;
  // Set when status === "error" — an UPLOAD error (mime/size validation,
  // network loss...), DIFFERENT from a content-reading error
  // (result.error, still treated as "ready").
  errorMessage?: string;
  abortController?: AbortController;
  // Made from a long text paste (handleComposerPaste), so it can be put
  // back into the textarea as text.
  fromPaste?: boolean;
}

// A booking the AI assistant pre-filled (step 9c) — ChatBookingDraft on the
// BE. Shown as a card that opens the lawyer's booking panel already filled
// in (lib/booking-prefill.ts); the user still books it themselves.
export interface ChatBookingDraft {
  lawyerSlug: string;
  lawyerName: string;
  serviceId: number;
  serviceName: string;
  // Whether the service may be held as a call (§3.1); the client picks
  // chat or chat + call in the booking panel, not the AI.
  allowsCall: boolean;
  durationMinutes: number;
  price: number;
  mode: "scheduled" | "instant";
  startAt: string | null;
  problemDescription: string;
}

// 👍/👎 on an AI answer — FeedbackRating / FeedbackReasonCode on the BE
// (chat-message-feedback.entity.ts). The reason only goes with "down".
export type FeedbackRating = "up" | "down";
export type FeedbackReasonCode =
  | "wrong"
  | "outdated"
  | "incomplete"
  | "off_topic"
  | "hard_to_read"
  | "other";

// A portal page a "staff_data" answer (a lawyer asking about their own
// data, staff-ai-assistant.md) points to — ChatLink on the BE, already
// limited there to portal paths. Shown as a "Xem chi tiết" card.
export interface ChatLink {
  label: string;
  href: string;
}

export interface MessageFeedback {
  rating: FeedbackRating;
  reasonCode: FeedbackReasonCode | null;
  reason: string | null;
}

export interface Message {
  id: number | string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  // The answer turn's status (e.g. "no_context", "error") — from the SSE
  // "message_saved" event while streaming, or from the saved message when
  // history is reloaded (null on older messages and stopped answers).
  status?: string | null;
  // Slug of the practice area the AI tagged the question with — the lawyer
  // suggestions under a "no_context" answer filter by it (see
  // lawyer-suggestions.tsx).
  practiceArea?: string | null;
  // Slugs of the lawyers a "lawyer_info" answer names, in order — a card
  // is shown for each (AnswerLawyers in lawyer-suggestions.tsx).
  lawyers?: string[] | null;
  bookingDraft?: ChatBookingDraft | null;
  links?: ChatLink[] | null;
  citations?: Citation[];
  // The language the AI detected for THIS ANSWER (e.g. "Vietnamese",
  // "English") — used to show the right "Nguồn"/"Source" word matching
  // the answer's language, which can differ from the currently selected
  // UI language (see chat-interface.tsx).
  language?: string | null;
  // Only present on a role="user" message that had a file/image attached
  // when sent.
  attachments?: Attachment[] | null;
  // true while content is temporary status text (e.g. "Đang đọc tệp đính
  // kèm...") from a "status" event, NOT a real answer — used to show a
  // spinner similar to the AI "thinking" state. The first real content
  // chunk clears this flag (see onStatus/onChunk in chat-store.ts).
  isStatusPlaceholder?: boolean;
  // The current user's own 👍/👎 on this answer (null = not rated).
  feedback?: MessageFeedback | null;
}

export interface ChatHistoryItem {
  id: number;
  // Used to route "/sessions/:slug" instead of exposing `id` in the URL
  // — undefined only for a draft session not yet saved on the BE
  // (a negative id, see createNewSession in chat-store.ts).
  slug?: string;
  title: string;
  isPinned?: boolean;
}

// The raw session shape returned by the BE (the chat-session module, Postgres).
export interface ChatSessionDto {
  id: number;
  slug: string;
  title: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

// The raw message shape returned by the BE (the chat-messages module,
// MongoDB — uses _id instead of id).
export interface ChatMessageDto {
  id?: number | string;
  _id?: string;
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
  citations?: Citation[] | null;
  language?: string | null;
  attachments?: Attachment[] | null;
  status?: string | null;
  practiceArea?: string | null;
  lawyers?: string[] | null;
  bookingDraft?: ChatBookingDraft | null;
  links?: ChatLink[] | null;
  feedback?: MessageFeedback | null;
}

// GET .../messages returns pages, newest first — see
// GetSessionMessagesResult on the BE (chat-messages.service.ts).
export interface GetMessagesPage {
  messages: ChatMessageDto[];
  nextCursor: string | null;
}

// GET /chats/sessions returns pages — see GetUserSessionsResult on the BE
// (chat-session.service.ts). `pinned` is always complete (no pagination),
// only `recent` (unpinned) is lazy-loaded via `nextCursor`.
export interface GetSessionsPage {
  pinned: ChatSessionDto[];
  recent: ChatSessionDto[];
  nextCursor: string | null;
}
