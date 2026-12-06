import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { Readable } from 'stream';
import { destroyWhenIdle } from 'src/common/stream-idle-timeout';
import { GeminiProvider } from '../gemini-provider/enums/gemini-provider.enum';

// Longest silence allowed on an /ask/stream answer (AI_STREAM_IDLE_TIMEOUT_SECONDS).
// Above the AI service's own Gemini timeout (120 s), so a slow model call
// still ends with the AI service's error answer before this fires.
const DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS = 180;

// Validity of a legal document (see Document.validityStatus), in the
// shape the AI service's IngestDocumentRequest/UpdateDocumentMetadataRequest
// accept. Optional on both sides, so either service can be deployed first.
export interface DocumentValidityPayload {
  documentNumber?: string | null;
  issuedDate?: string | null;
  effectiveDate?: string | null;
  expiredDate?: string | null;
  validityStatus?: string | null;
  replacedBy?: string | null;
  // Links to other documents of the store, as labels ("title (số
  // hiệu)"). An empty list clears. See document/document-relations.ts.
  replaces?: string[];
  amends?: string[];
  amendedBy?: string[];
  // The same amending links as document ids: what the AI service follows to
  // find the amendment of an article (labels change with the title, and two
  // documents can share one).
  amendsIds?: number[];
  amendedByIds?: number[];
}

export interface IngestDocumentPayload extends DocumentValidityPayload {
  documentId: number;
  objectKey: string;
  originalFileName: string;
  title: string;
  // Who embeds the chunks (the admin's choice); an AI service that doesn't
  // know the field falls back to its DEFAULT_GEMINI_PROVIDER.
  geminiProvider?: GeminiProvider;
}

export interface UpdateDocumentMetadataPayload extends DocumentValidityPayload {
  title?: string;
}

export interface IngestDocumentResult {
  document_id: number;
  source_file: string;
  object_key: string;
  total_chunks: number;
  postgres_saved: number;
  elasticsearch_saved: number;
  title?: string | null;
  cancelled: boolean;
}

export interface DeleteDocumentChunksResult {
  document_id: number;
  postgres_deleted: number;
  elasticsearch_deleted: number;
}

export interface UpdateDocumentMetadataResult {
  document_id: number;
  title: string | null;
  postgres_updated: number;
  elasticsearch_updated: number;
}
export interface AskChatTurn {
  role: 'user' | 'assistant';
  content: string;
  // Attachments the user sent WITH THIS past turn (see
  // ChatMessage.attachments) — resent alongside history so a later
  // follow-up question that doesn't re-attach the file still has access to
  // it. The AI service builds a fresh, stateless graph per request (no
  // checkpointer), so this is its only way to "remember" a file beyond the
  // turn it was attached to. Undefined for assistant turns and user turns
  // with no attachment.
  attachments?: AskAttachment[];
  // Citations THIS past assistant turn's answer actually used (see
  // ChatMessage.citations) — only meaningful on role="assistant" turns.
  // Needed so a LATER reformat-only turn ("summarize this", "translate
  // this") can re-attach the right sources: a reformat does no new
  // retrieval, so without the original turn's citations, the "[[n]]"
  // markers it copies into the reformatted text have nothing to point to
  // and render as plain, unclickable numbers on the FE.
  citations?: Citation[];
  // The AI service's status for THIS past assistant answer ("answered",
  // "clarify", "unsafe", "out_of_scope"...; see ChatMessage.status) — only
  // on role="assistant" turns. Lets the AI service see how many times in a
  // row the user got the same kind of refusal, so it can answer a repeated
  // harmful/off-topic question more fully instead of repeating itself, and
  // that the last answer asked back ("clarify", one or more questions):
  // the user is now replying to it, and the AI must answer instead of
  // asking again.
  status?: string;
}

// A reference to a file already uploaded to Minio (not bytes) — the AI
// service downloads it itself by objectKey (a shared bucket, see
// chat-attachment.service.ts and ai/src/services/minio_service.py),
// avoiding bloating the HTTP payload between the two services.
export interface AskAttachment {
  objectKey: string;
  fileName: string;
  mimeType: string;
  // Text already resolved at attach time (see
  // chat-attachment.service.ts::uploadAttachment) — when present, the AI
  // service skips downloading+parsing/OCR-ing it again (see
  // AttachmentInput.resolved_text on the AI service side). Doesn't apply
  // to images.
  extractedText?: string;
}

export interface ResolveAttachmentResult {
  file_name: string;
  mime_type: string;
  is_image: boolean;
  extracted_text: string | null;
  error: string | null;
}

// Matches the field names (snake_case) of TokenUsage on the AI service
// side — the FastAPI response goes through no transform, kept as the
// original JSON.
export interface TokenUsage {
  prompt_tokens: number;
  answer_tokens: number;
  thinking_tokens: number;
  total_tokens: number;
  embedding_characters: number;
}

// Matches the field names (snake_case) of the Citation schema on the AI
// service side (src/schemas/ask.py) — the FastAPI response goes through
// no transform.
export interface Citation {
  // The original "DOCUMENT n" block number — used by the FE to match the
  // "[[n]]" marker the AI inlines in the answer to this exact citation
  // (see chat-interface.tsx).
  index: number;
  text: string;
  content: string;
  document_title: string | null;
  article: string | null;
  clause: string | null;
  point: string | null;
  source_file: string | null;
  document_id: number | null;
  score: number;
  // The page the chunk starts on (1-indexed), or null for TXT/DOCX
  // sources and documents ingested before this field existed. The FE
  // only uses it as a fallback for scanned PDFs, which have no text
  // layer to search for the exact passage — see pdf-citation-viewer.tsx.
  page: number | null;
  // "web" when the AI service found nothing in the legal document store
  // and answered from a web search — such a citation has no document_id
  // and carries the page's url/site instead. Missing on citations saved
  // before web search existed (treat as "internal").
  source_type?: 'internal' | 'web';
  url?: string | null;
  site?: string | null;
}

export interface AskResult {
  answer: string;
  citations: Citation[];
  status: string;
  token_usage: TokenUsage;
  // Language detected from the question (e.g. "Vietnamese", "English") —
  // passed back verbatim when calling generateTitle/generateTitleStream
  // so the title is in the same language as the answer, without
  // detecting it again.
  language: string;
  // Slug of the practice area the question belongs to (one of the
  // AskPracticeArea sent), null when it isn't a legal question or matches
  // none — the chat suggests lawyers in that area on no_context.
  practice_area?: string | null;
  // Slugs of the lawyers a "lawyer_info" answer names (a question about
  // the platform's lawyers, answered from the public lawyer endpoints) —
  // the chat shows a card for each. Absent/empty for every other status.
  lawyers?: string[];
  // The booking a "lawyer_info" answer pre-filled, if the user asked to
  // book — see AskBookingDraft.
  booking?: AskBookingDraft | null;
  // The AI service's id for this turn — the key of its node_metrics.jsonl
  // rows and log lines. Absent from an AI service older than this field.
  request_id?: string | null;
  // Pages a "staff_data" answer points to ("Xem chi tiết"), see AskLink.
  links?: AskLink[];
}

// Who asks, read from the signed-in account (never from what the message
// claims): the name lets the AI call them by it and answer "what's my
// name", the persona picks the part of the platform it answers for. A
// lawyer or an admin also asks about their own data (staff-ai-assistant.md):
// the AI service reads it with `dataToken` — signed by
// AssistantDataTokenService for this account, good only for
// /assistant-data/* — never with the user's login token. A client has none.
export interface AskAsker {
  name: string;
  persona: 'client' | 'lawyer' | 'admin';
  dataToken: string | null;
}

// A portal page a "staff_data" answer links to, e.g.
// { label: 'Thu nhập', href: '/lawyer/earnings' }. The paths are the web
// portal's; the app maps them to its own screens.
export interface AskLink {
  label: string;
  href: string;
}

// A practice area the AI service's intent guard may tag the question with
// (see AskResult.practice_area) — the active PracticeAreas, sent with every
// question since the AI service keeps no copy of its own.
export interface AskPracticeArea {
  slug: string;
  name: string;
}

// A booking the AI's lawyer assistant pre-filled from the conversation and
// checked against the public lawyer data (step 9c) — snake_case as the AI
// service sends it. Never a booking: the user still confirms it in the
// booking panel, where POST /consultations checks everything again.
export interface AskBookingDraft {
  lawyer_slug: string;
  lawyer_name: string;
  service_id: number;
  service_name: string;
  // Whether the service may be held as a call (§3.1) — the client still
  // picks chat or chat + call in the booking panel, the AI never does.
  allows_call: boolean;
  duration_minutes: number;
  price: number;
  mode: 'scheduled' | 'instant';
  start_at: string | null;
  problem_description: string;
}

export interface SummarizeHistoryResult {
  summary: string;
  token_usage: TokenUsage;
}

export interface GenerateTitleResult {
  title: string;
  token_usage: TokenUsage;
}

// No asker (an older caller): the AI service then answers as for an
// unnamed client, with no data tools.
function askerFields(asker: AskAsker | null | undefined) {
  if (!asker) return {};
  return {
    asker_name: asker.name,
    persona: asker.persona,
    ...(asker.dataToken ? { data_token: asker.dataToken } : {}),
  };
}

@Injectable()
export class AiService {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  async ingestDocument(
    payload: IngestDocumentPayload,
  ): Promise<IngestDocumentResult> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.post<IngestDocumentResult>(
        `${baseUrl}/ingestions/documents`,
        payload,
      ),
    );

    return response.data;
  }

  async deleteDocumentChunks(
    documentId: number,
  ): Promise<DeleteDocumentChunksResult> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.delete<DeleteDocumentChunksResult>(
        `${baseUrl}/ingestions/documents/${documentId}/chunks`,
      ),
    );

    return response.data;
  }

  // Only the fields in `payload` change on the AI side (a missing field is
  // left as is, null clears it).
  async updateDocumentMetadata(
    documentId: number,
    payload: UpdateDocumentMetadataPayload,
  ): Promise<UpdateDocumentMetadataResult> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.patch<UpdateDocumentMetadataResult>(
        `${baseUrl}/ingestions/documents/${documentId}/metadata`,
        payload,
      ),
    );

    return response.data;
  }

  async ask(
    question: string,
    history: AskChatTurn[],
    targetWords: number,
    maxOutputTokens: number,
    styleKey?: string | null,
    attachments?: AskAttachment[],
    geminiProvider?: GeminiProvider,
    geminiModel?: string,
    practiceAreas?: AskPracticeArea[],
    historySummary?: string | null,
    asker?: AskAsker | null,
    thinkingLevel?: string | null,
  ): Promise<AskResult> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.post<AskResult>(`${baseUrl}/ask`, {
        question,
        history,
        target_words: targetWords,
        max_output_tokens: maxOutputTokens,
        style_key: styleKey,
        attachments,
        gemini_provider: geminiProvider,
        gemini_model: geminiModel,
        practice_areas: practiceAreas,
        history_summary: historySummary ?? null,
        thinking_level: thinkingLevel ?? null,
        ...askerFields(asker),
      }),
    );

    return response.data;
  }

  // Called RIGHT AFTER an attachment is uploaded to Minio (when the user
  // picks the file, before they've necessarily hit Send) — downloads +
  // parses/OCRs it ahead of time, so at the real send moment the AI
  // service doesn't have to redo it (see chat-attachment.service.ts).
  async resolveAttachment(
    objectKey: string,
    fileName: string,
    mimeType: string,
  ): Promise<ResolveAttachmentResult> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.post<ResolveAttachmentResult>(
        `${baseUrl}/attachments/resolve`,
        { objectKey, fileName, mimeType },
      ),
    );

    return response.data;
  }

  async generateTitle(
    question: string,
    answer: string,
    language = 'Vietnamese',
    geminiProvider?: GeminiProvider,
    geminiModel?: string,
  ): Promise<GenerateTitleResult> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.post<GenerateTitleResult>(`${baseUrl}/titles`, {
        question,
        answer,
        language,
        gemini_provider: geminiProvider,
        gemini_model: geminiModel,
      }),
    );

    return response.data;
  }

  async askStream(
    question: string,
    history: AskChatTurn[],
    targetWords: number,
    maxOutputTokens: number,
    styleKey?: string | null,
    attachments?: AskAttachment[],
    geminiProvider?: GeminiProvider,
    geminiModel?: string,
    practiceAreas?: AskPracticeArea[],
    historySummary?: string | null,
    asker?: AskAsker | null,
    thinkingLevel?: string | null,
  ): Promise<Readable> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.post<Readable>(
        `${baseUrl}/ask/stream`,
        {
          question,
          history,
          target_words: targetWords,
          max_output_tokens: maxOutputTokens,
          style_key: styleKey,
          attachments,
          gemini_provider: geminiProvider,
          gemini_model: geminiModel,
          practice_areas: practiceAreas,
          history_summary: historySummary ?? null,
          thinking_level: thinkingLevel ?? null,
          ...askerFields(asker),
        },
        { responseType: 'stream' },
      ),
    );

    return destroyWhenIdle(response.data, this.streamIdleTimeoutMs());
  }

  private streamIdleTimeoutMs(): number {
    const seconds = Number(
      this.configService.get<string>('AI_STREAM_IDLE_TIMEOUT_SECONDS'),
    );
    return (
      (Number.isFinite(seconds) && seconds > 0
        ? seconds
        : DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS) * 1000
    );
  }

  async generateTitleStream(
    question: string,
    answer: string,
    language = 'Vietnamese',
    geminiProvider?: GeminiProvider,
    geminiModel?: string,
  ): Promise<Readable> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.post<Readable>(
        `${baseUrl}/titles/stream`,
        {
          question,
          answer,
          language,
          gemini_provider: geminiProvider,
          gemini_model: geminiModel,
        },
        { responseType: 'stream' },
      ),
    );

    // The title comes after the answer, on the same response: a stalled
    // title would otherwise keep that response open for good.
    return destroyWhenIdle(response.data, this.streamIdleTimeoutMs());
  }

  // Folds turns that left a session's recent window into its rolling
  // summary (see ChatHistoryMemoryService) — the AI service always uses its
  // lite model for this. Rejects (HTTP 502) when Gemini fails.
  async summarizeHistory(
    oldSummary: string | null,
    turns: AskChatTurn[],
    language?: string,
    geminiProvider?: GeminiProvider,
  ): Promise<SummarizeHistoryResult> {
    const baseUrl = this.configService.getOrThrow<string>('AI_SERVICE_URL');

    const response = await firstValueFrom(
      this.httpService.post<SummarizeHistoryResult>(
        `${baseUrl}/summarize-history`,
        {
          old_summary: oldSummary,
          turns,
          language,
          gemini_provider: geminiProvider,
        },
      ),
    );

    return response.data;
  }
}
