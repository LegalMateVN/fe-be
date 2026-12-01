import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { Citation } from '../../ai/ai.service';

// Only role="assistant" messages have real usage (each question-answer
// turn costs tokens across the AI service's question-processing +
// answer-generation steps — attached to the AI's message since that's
// where a turn's result gets "finalized", a user message doesn't cost
// tokens on its own). answerTokens = tokens of the visible answer,
// thinkingTokens = tokens the model uses to "think" internally (Gemini
// thinking_config, not shown in the answer but still billed) — the 2
// fields do NOT overlap, and adding them still differs slightly from
// totalTokens because of promptTokens. embeddingCharacters is the
// billed character count for the embedding step (the Gemini API doesn't
// return a token count for embedding, only a character count).
export class TokenUsage {
  promptTokens: number;
  answerTokens: number;
  thinkingTokens: number;
  totalTokens: number;
  embeddingCharacters: number;
}

// A snapshot of an attachment's metadata — objectKey points to Minio (a
// shared bucket). Only present on role="user" messages (see
// ChatMessagesService.addMessage/addMessageStream).
export class ChatAttachment {
  objectKey: string;
  fileName: string;
  mimeType: string;
  size: number;
  // Text resolved at attach time (see ChatAttachmentService.uploadAttachment)
  // — persisted here (the `attachments` @Prop below is [Object]/Mixed, so
  // this was already being stored, just not declared) and resent as
  // history on later turns (see ChatMessagesService.getRecentHistory) so a
  // follow-up question that doesn't re-attach the file still has access to
  // it — the AI service keeps no memory of its own across requests. null
  // for images (no text extraction) or when resolving failed.
  extractedText: string | null;
}

// A booking the AI pre-filled (see AskBookingDraft), camelCase like the
// rest of the message — the FE turns it into a link that opens the
// lawyer's booking panel already filled in. Not a booking, and not
// re-checked here: the panel shows live free times and POST
// /consultations validates when the user confirms.
export class ChatBookingDraft {
  lawyerSlug: string;
  lawyerName: string;
  serviceId: number;
  serviceName: string;
  allowsCall: boolean;
  durationMinutes: number;
  price: number;
  mode: 'scheduled' | 'instant';
  startAt: string | null;
  problemDescription: string;
}

// See ChatMessage.links.
export interface ChatLink {
  label: string;
  href: string;
}

@Schema({ timestamps: true })
export class ChatMessage extends Document {
  // Points to the ChatSessions table on the Postgres side (no real FK,
  // just a numeric id)
  @Prop({ required: true })
  sessionId: number;

  @Prop({ required: true, enum: ['user', 'assistant'] })
  role: string;

  @Prop({ required: true })
  content: string;

  // Legal source citations (Điều/Khoản/Điểm) the AI service determined
  // the model actually used to answer — see ChatMessagesService.
  @Prop({ type: [Object], required: false, default: null })
  citations: Citation[] | null;

  // File(s)/image(s) the user attached when sending this message — see
  // ChatAttachment.
  @Prop({ type: [Object], required: false, default: null })
  attachments: ChatAttachment[] | null;

  // The language the AI service detected for this question-answer turn
  // (e.g. "Vietnamese", "English") — used by the FE to show the correct
  // "Nguồn"/"Source" word matching the ANSWER's language, not the
  // currently selected UI language (the two can differ, e.g. a
  // Vietnamese UI but the user asked in English).
  @Prop({ type: String, required: false, default: null })
  language: string | null;

  // The AI service's status for this answer ("answered", "clarify" — the
  // AI asks back instead of answering, one message that may hold several
  // questions (any length), "no_context",
  // "out_of_scope", "error"...) — only on role="assistant" messages, null
  // for user messages, an answer the user stopped mid-way, and messages
  // predating this field. Kept so a reloaded session still shows what
  // depends on it, e.g. the lawyer suggestions under a no_context answer.
  @Prop({ type: String, required: false, default: null })
  status: string | null;

  // Slug of the practice area the AI tagged the question with (see
  // AskResult.practice_area) — the FE suggests lawyers in this area under a
  // no_context answer. Not a live reference: an area renamed/hidden later
  // just matches no lawyer and the FE falls back to the best-rated ones.
  @Prop({ type: String, required: false, default: null })
  practiceArea: string | null;

  // Slugs of the lawyers a "lawyer_info" answer names, in order (see
  // AskResult.lawyers) — the FE shows a card for each, read fresh from
  // GET /lawyers?slugs= so ratings and presence are never stale. null on
  // every other answer.
  @Prop({ type: [String], required: false, default: null })
  lawyers: string[] | null;

  // See ChatBookingDraft — null on every answer that didn't pre-fill one.
  @Prop({ type: Object, required: false, default: null })
  bookingDraft: ChatBookingDraft | null;

  // Portal pages a "staff_data" answer (a lawyer's or admin's question
  // about their own data, staff-ai-assistant.md) links to, in order —
  // { label, href } with the web portal's path. null on every other answer.
  @Prop({ type: [Object], required: false, default: null })
  links: ChatLink[] | null;

  @Prop({ type: Object, required: false, default: null })
  tokenUsage: TokenUsage | null;

  // The "thinking" level the user chose when sending this question — only
  // present on role="assistant" messages, null for user messages or
  // messages predating this feature. thinkingLevelId points to the
  // ThinkingLevels table (Postgres, admin CRUD-able — see
  // ThinkingLevelModule); the 2 label fields are a SNAPSHOT of the
  // display name at send time (both languages, since the backend doesn't
  // know the client's display locale), not a live join — an admin later
  // renaming/deleting a level doesn't retroactively change the name
  // already shown on an old message.
  @Prop({ type: Number, required: false, default: null })
  thinkingLevelId: number | null;

  @Prop({ type: String, required: false, default: null })
  thinkingLevelLabelVi: string | null;

  @Prop({ type: String, required: false, default: null })
  thinkingLevelLabelEn: string | null;

  // Time (ms) from calling the AI service to receiving the complete
  // answer — measured on the NestJS side (wrapping the call to the AI
  // service) since the AI service currently only logs latency to a local
  // file (see ai/src/services/node_metrics_service.py), it doesn't return
  // this field via the API. null for messages created before this field
  // existed, or a message saved partway when the user hit Stop.
  @Prop({ type: Number, required: false, default: null })
  responseTimeMs: number | null;

  // The AI service's request_id for this answer (AskResult.request_id) —
  // the key to look the turn up in the AI's node_metrics.jsonl and logs,
  // copied onto 👍/👎 feedback (see ChatFeedbackService). null for user
  // messages, stopped answers and answers from before this field.
  @Prop({ type: String, required: false, default: null })
  requestId: string | null;
}

export const ChatMessageSchema = SchemaFactory.createForClass(ChatMessage);

// Reading one session's turns in order — the chat itself, and the
// admin's question statistics pairing an answer with the question above
// it (question-stats.rules.ts).
ChatMessageSchema.index({ sessionId: 1, createdAt: 1 });
// The statistics scan: questions of a date range, newest first, and the
// answers of one range grouped by status or practice area.
ChatMessageSchema.index({ role: 1, createdAt: -1 });
// The answers the assistant could not give, newest first.
ChatMessageSchema.index({ status: 1, createdAt: -1 });
