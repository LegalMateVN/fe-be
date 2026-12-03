import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Response } from 'express';
import { Model } from 'mongoose';
import {
  AiService,
  AskAttachment,
  AskBookingDraft,
  AskChatTurn,
  AskLink,
  AskPracticeArea,
  AskAsker,
  Citation,
  TokenUsage as AiTokenUsage,
} from '../ai/ai.service';
import {
  AssistantDataTokenService,
  isDataRole,
} from '../assistant-data/assistant-data-token.service';
import { ChatFeedbackService } from '../chat-feedback/chat-feedback.service';
import { MyFeedbackDto } from '../chat-feedback/dto/set-feedback.dto';
import { ChatSessionService } from '../chat-session/chat-session.service';
import { GeminiProvider } from '../gemini-provider/enums/gemini-provider.enum';
import { GeminiProviderService } from '../gemini-provider/gemini-provider.service';
import { PracticeAreaService } from '../practice-area/practice-area.service';
import { ThinkingLevel } from '../thinking-level/entities/thinking-level.entity';
import { ThinkingLevelService } from '../thinking-level/thinking-level.service';
import { UserService } from '../user/user.service';
import { formatSseEvent, parseSseStream } from '../../global/sse';
import { Role } from '../../global/globalEnum';
import { t } from '../../i18n/messages';
import { ChatAttachmentService } from './chat-attachment.service';
import { toChatLinks } from './chat-links';
import { ChatHistoryMemoryService } from './chat-history-memory.service';
import {
  ChatBookingDraft,
  ChatLink,
  ChatMessage,
  TokenUsage,
} from './schemas/chat-message.schema';
import { CreateMessageDto, MessageRole } from './dto/create-message.dto';

// The AI service returns token_usage in snake_case (raw JSON from
// FastAPI) — converted to camelCase to match the fields in the
// ChatMessage schema/ChatSession entity.
// What the AI service streams back (src/api/ask.py, titles.py), snake_case
// as FastAPI sends it. Events of another type are ignored.
type AiStreamEvent =
  | { type: 'status'; text: string }
  | { type: 'citations'; citations: Citation[] }
  | { type: 'chunk'; text: string }
  | {
      type: 'done';
      status?: string;
      language?: string | null;
      token_usage?: AiTokenUsage | null;
      practice_area?: string | null;
      lawyers?: string[];
      booking?: AskBookingDraft | null;
      links?: AskLink[];
      request_id?: string | null;
    };

const toMongoTokenUsage = (usage: AiTokenUsage): TokenUsage => ({
  promptTokens: usage.prompt_tokens,
  answerTokens: usage.answer_tokens,
  thinkingTokens: usage.thinking_tokens,
  totalTokens: usage.total_tokens,
  embeddingCharacters: usage.embedding_characters,
});

// Same snake_case -> camelCase conversion for the AI's pre-filled booking.
const toChatBookingDraft = (
  draft: AskBookingDraft | null | undefined,
): ChatBookingDraft | null =>
  draft
    ? {
        lawyerSlug: draft.lawyer_slug,
        lawyerName: draft.lawyer_name,
        serviceId: draft.service_id,
        serviceName: draft.service_name,
        allowsCall: draft.allows_call,
        durationMinutes: draft.duration_minutes,
        price: draft.price,
        mode: draft.mode,
        startAt: draft.start_at,
        problemDescription: draft.problem_description,
      }
    : null;

const MESSAGES_PAGE_SIZE = 30;

// A heuristic, NOT the authoritative decision (the AI service's own intent
// guard — see ai/src/prompts/intent_guard/guard.md — decides that for
// real). Its only job is deciding how much history to FETCH before
// calling the AI service, since that decision has to happen before the
// guard classifies the question: the whole conversation word for word, or
// the usual summary + recent window (see
// ChatHistoryMemoryService.buildAskHistory). Safe when wrong either way: a false
// positive just fetches more messages than needed (harmless, the guard
// still won't treat it as a full-conversation summary if it isn't one); a
// false negative just means the AI service falls back to summarizing
// whatever smaller window it already got, instead of the whole session.
// Matched against a DIACRITIC-STRIPPED lowercase copy of the content
// (see stripDiacritics) — Vietnamese users very often type without tone
// marks ("tom tat" instead of "tóm tắt"), and matching only the accented
// form would silently miss most real typing of this request.
const SUMMARY_VERB_RE = /tom tat|recap|summar(y|ize)/;
const CONVERSATION_NOUN_RE =
  /cuoc (tro chuyen|hoi thoai)|doan (chat|hoi thoai)|phien (chat|tro chuyen|lam viec)|conversation|\bchat\b|\bsession\b/;

function stripDiacritics(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
}

function looksLikeFullConversationSummaryRequest(content: string): boolean {
  const normalized = stripDiacritics(content);
  return (
    SUMMARY_VERB_RE.test(normalized) && CONVERSATION_NOUN_RE.test(normalized)
  );
}

// "Dịch câu trả lời đầu tiên", "câu trước nữa cơ": a pointer at an answer
// that may have left the recent window. Same kind of heuristic as above —
// a false positive only fetches more messages.
const ANSWER_NOUN_RE = /\bcau\b|tra loi|tin nhan|answer|reply|message/;
const EARLIER_RE =
  /dau tien|ban dau|luc dau|truoc nua|truoc do nua|\bfirst\b|\bearlier\b/;

function pointsAtAnEarlierAnswer(content: string): boolean {
  const normalized = stripDiacritics(content);
  return ANSWER_NOUN_RE.test(normalized) && EARLIER_RE.test(normalized);
}

export function needsWholeConversation(content: string): boolean {
  return (
    looksLikeFullConversationSummaryRequest(content) ||
    pointsAtAnEarlierAnswer(content)
  );
}

// A message as GET .../messages returns it: the stored fields plus, on an
// assistant message the current user rated, their 👍/👎 (null otherwise).
export type ChatMessageWithFeedback = Record<string, unknown> & {
  feedback: MyFeedbackDto | null;
};

export interface GetSessionMessagesResult {
  messages: ChatMessageWithFeedback[];
  // The _id of the oldest message in this page — passed back as the
  // cursor to fetch the next older page. null means the very first
  // message has been reached.
  nextCursor: string | null;
}
// A function, not a const — t() must be read AT THE MOMENT the error
// happens (within a request) to get the right user locale, not when the
// module is loaded.
function getAiUnavailableMessage(): string {
  return t('chat.aiUnavailable');
}

@Injectable()
export class ChatMessagesService {
  private readonly logger = new Logger(ChatMessagesService.name);

  constructor(
    private readonly chatSessionService: ChatSessionService,
    private readonly aiService: AiService,
    private readonly thinkingLevelService: ThinkingLevelService,
    private readonly geminiProviderService: GeminiProviderService,
    private readonly chatAttachmentService: ChatAttachmentService,
    private readonly userService: UserService,
    private readonly practiceAreaService: PracticeAreaService,
    @InjectModel(ChatMessage.name)
    private readonly chatMessageModel: Model<ChatMessage>,
    private readonly historyMemory: ChatHistoryMemoryService,
    private readonly dataTokens: AssistantDataTokenService,
    private readonly chatFeedbackService: ChatFeedbackService,
  ) {}

  // Lazy-loaded: by default returns the MOST RECENT page (the user always
  // cares about the end of the conversation first), the FE only calls
  // again with a cursor to fetch older messages when scrolled to the top.
  // Uses an _id-based cursor (a Mongo ObjectId naturally sorts by
  // creation time) instead of skip/limit — skip gets progressively slower
  // as history grows since Mongo still has to scan through every skipped
  // document.
  async getSessionMessages(
    sessionId: number,
    userId: number,
    cursor?: string,
    limit: number = MESSAGES_PAGE_SIZE,
  ): Promise<GetSessionMessagesResult> {
    await this.chatSessionService.getSessionForUser(sessionId, userId);

    const filter = cursor ? { sessionId, _id: { $lt: cursor } } : { sessionId };

    // Fetches one extra document to know whether an older page still
    // exists, without a separate total-message count.
    const page = await this.chatMessageModel
      .find(filter)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .exec();

    const hasMore = page.length > limit;
    const messages = (hasMore ? page.slice(0, limit) : page).reverse();
    const feedback = await this.chatFeedbackService.getMyFeedback(
      userId,
      messages
        .filter((message) => message.role === 'assistant')
        .map((message) => String(message._id)),
    );

    return {
      messages: messages.map((message) => ({
        ...(message.toJSON() as unknown as Record<string, unknown>),
        feedback: feedback.get(String(message._id)) ?? null,
      })),
      nextCursor: hasMore ? String(messages[0]._id) : null,
    };
  }

  async addMessage(
    sessionId: number,
    userId: number,
    createMessageDto: CreateMessageDto,
  ) {
    await this.chatSessionService.getSessionForUser(sessionId, userId);
    if (createMessageDto.role === MessageRole.USER) {
      await this.userService.ensureWithinTokenQuota(userId);
    }

    const { history, historySummary } =
      await this.historyMemory.buildAskHistory(
        sessionId,
        needsWholeConversation(createMessageDto.content),
      );

    // MUST commit (move out of staging) BEFORE saving the message/calling
    // the AI service — see the full explanation in
    // ChatAttachmentService.commitAttachments. Can throw a
    // BadRequestException (an expired file) or ForbiddenException (an
    // invalid objectKey) — let it propagate straight up to the
    // controller, do NOT save an empty/partial message if this fails.
    const attachments = createMessageDto.attachments?.length
      ? await this.chatAttachmentService.commitAttachments(
          userId,
          createMessageDto.attachments,
        )
      : createMessageDto.attachments;

    const userMessage = new this.chatMessageModel({
      sessionId,
      role: createMessageDto.role,
      content: createMessageDto.content,
      attachments: attachments ?? null,
    });
    await userMessage.save();

    await this.chatSessionService.touchSession(sessionId);

    if (createMessageDto.role !== MessageRole.USER) {
      return userMessage;
    }

    const isFirstMessage = history.length === 0 && !historySummary;
    // 2 independent lookups (neither depends on the other's result) — run
    // in parallel instead of sequentially to save a few dozen ms before
    // calling the AI service, see latency-optimization-notes.md in the
    // "ai" repo (the backend side contributes very little compared to the
    // AI service, but this is a safe win with no tradeoff).
    const [
      thinkingLevel,
      { provider: geminiProvider, model: geminiModel },
      practiceAreas,
      asker,
    ] = await Promise.all([
      this.thinkingLevelService.resolveForRequest(
        createMessageDto.thinkingLevelId,
      ),
      this.geminiProviderService.getCurrentConfig(),
      this.getAskPracticeAreas(),
      this.askerContext(userId),
    ]);

    return this.replyWithAi(
      sessionId,
      userId,
      createMessageDto.content,
      history,
      historySummary,
      isFirstMessage,
      thinkingLevel,
      geminiProvider,
      geminiModel,
      practiceAreas,
      asker,
      attachments,
    );
  }

  // The streaming variant of addMessage(): the user message is still
  // saved the same way, but the AI answer is relayed chunk by chunk over
  // SSE instead of waiting for the whole thing before returning once.
  // `res` is already opened by the controller (with the
  // text/event-stream header already set).
  async addMessageStream(
    sessionId: number,
    userId: number,
    createMessageDto: CreateMessageDto,
    res: Response,
  ): Promise<void> {
    await this.chatSessionService.getSessionForUser(sessionId, userId);
    if (createMessageDto.role === MessageRole.USER) {
      await this.userService.ensureWithinTokenQuota(userId);
    }

    const { history, historySummary } =
      await this.historyMemory.buildAskHistory(
        sessionId,
        needsWholeConversation(createMessageDto.content),
      );

    // See the matching comment in addMessage() — same reason, same
    // handling. An error here propagates OUTSIDE this function (caught by
    // the controller, relayed via the SSE "error" event — see
    // ChatMessagesController.addMessageStream), it doesn't fall into
    // streamAiReply's own catch branch.
    const attachments = createMessageDto.attachments?.length
      ? await this.chatAttachmentService.commitAttachments(
          userId,
          createMessageDto.attachments,
        )
      : createMessageDto.attachments;

    const userMessage = new this.chatMessageModel({
      sessionId,
      role: createMessageDto.role,
      content: createMessageDto.content,
      attachments: attachments ?? null,
    });
    await userMessage.save();

    await this.chatSessionService.touchSession(sessionId);

    // Tells the FE the REAL objectKey (already moved to
    // CHAT_ATTACHMENT_COMMITTED_PREFIX by commitAttachments above) of the
    // files just sent — the user message bubble the FE just added
    // optimistically to state still has the original staging objectKey
    // from attach time (see chat-store.ts::sendMessage), so without this
    // update, every view/download of that file within the current session
    // (no reload) would wrongly call the now-moved objectKey, resulting
    // in a NoSuchKey error.
    if (attachments?.length) {
      res.write(formatSseEvent({ type: 'attachments', attachments }));
    }

    if (createMessageDto.role !== MessageRole.USER) {
      res.write(formatSseEvent({ type: 'end' }));
      return;
    }

    const isFirstMessage = history.length === 0 && !historySummary;
    // 2 independent lookups (neither depends on the other's result) — run
    // in parallel instead of sequentially to save a few dozen ms before
    // calling the AI service, see latency-optimization-notes.md in the
    // "ai" repo (the backend side contributes very little compared to the
    // AI service, but this is a safe win with no tradeoff).
    const [
      thinkingLevel,
      { provider: geminiProvider, model: geminiModel },
      practiceAreas,
      asker,
    ] = await Promise.all([
      this.thinkingLevelService.resolveForRequest(
        createMessageDto.thinkingLevelId,
      ),
      this.geminiProviderService.getCurrentConfig(),
      this.getAskPracticeAreas(),
      this.askerContext(userId),
    ]);

    await this.streamAiReply(
      sessionId,
      userId,
      createMessageDto.content,
      history,
      historySummary,
      isFirstMessage,
      thinkingLevel,
      geminiProvider,
      geminiModel,
      practiceAreas,
      asker,
      res,
      attachments,
    );
  }

  private async streamAiReply(
    sessionId: number,
    userId: number,
    question: string,
    history: AskChatTurn[],
    historySummary: string | null,
    isFirstMessage: boolean,
    thinkingLevel: ThinkingLevel,
    geminiProvider: GeminiProvider,
    geminiModel: string,
    practiceAreas: AskPracticeArea[],
    asker: AskAsker | null,
    res: Response,
    attachments?: AskAttachment[],
  ): Promise<void> {
    let citations: Citation[] = [];
    let fullAnswer = '';
    let status = 'answered';
    let language = 'Vietnamese';
    let practiceArea: string | null = null;
    let lawyers: string[] | null = null;
    let bookingDraft: ChatBookingDraft | null = null;
    let links: ChatLink[] | null = null;
    let requestId: string | null = null;
    let tokenUsage: TokenUsage = {
      promptTokens: 0,
      answerTokens: 0,
      thinkingTokens: 0,
      totalTokens: 0,
      embeddingCharacters: 0,
    };
    // Set to true when the client (the FE's Stop button, or a closed tab)
    // disconnects mid-way — used to: (1) cancel the upstream to the AI
    // service instead of pointlessly reading further, (2) stop writing to
    // an already-closed res, (3) branch into saving the partial answer
    // instead of treating this as a system error.
    let clientDisconnected = false;
    const startedAt = Date.now();

    try {
      const upstream = await this.aiService.askStream(
        question,
        history,
        thinkingLevel.targetWords,
        thinkingLevel.maxOutputTokens,
        thinkingLevel.styleKey,
        attachments,
        geminiProvider,
        geminiModel,
        practiceAreas,
        historySummary,
        asker,
        thinkingLevel.geminiThinkingLevel,
      );

      const onClientClose = () => {
        // Node's 'close' fires both when the response completed normally
        // (not just on an early disconnect), and can fire late — after
        // this function has already returned, once the controller has
        // called res.end() and the socket actually closes (e.g. the
        // browser closes the tab, keep-alive expires). res.writableEnded
        // is only true AFTER we've actively called res.end() ourselves —
        // so this is a reliable way to tell them apart: false at this
        // point means the connection died BEFORE we got to finish, i.e. a
        // real stop.
        if (res.writableEnded) return;
        clientDisconnected = true;
        upstream.destroy();
      };
      res.on('close', onClientClose);

      try {
        for await (const event of parseSseStream<AiStreamEvent>(upstream)) {
          if (event.type === 'status') {
            // Just relayed verbatim for the FE to show temporarily (e.g.
            // "Đang đọc tệp đính kèm...") while waiting on OCR/parsing —
            // not saved to the DB, doesn't affect fullAnswer/citations.
            if (!clientDisconnected) {
              res.write(formatSseEvent({ type: 'status', text: event.text }));
            }
          } else if (event.type === 'citations') {
            citations = event.citations;
            if (!clientDisconnected) {
              res.write(formatSseEvent({ type: 'citations', citations }));
            }
          } else if (event.type === 'chunk') {
            fullAnswer += event.text;
            if (!clientDisconnected) {
              res.write(formatSseEvent({ type: 'chunk', text: event.text }));
            }
          } else if (event.type === 'done') {
            if (event.status) {
              status = event.status;
            }
            if (event.language) {
              language = event.language;
            }
            if (event.token_usage) {
              tokenUsage = toMongoTokenUsage(event.token_usage);
            }
            practiceArea = event.practice_area ?? null;
            requestId = event.request_id ?? null;
            lawyers = event.lawyers?.length ? event.lawyers : null;
            bookingDraft = toChatBookingDraft(event.booking);
            links = toChatLinks(event.links);
          }
        }
      } finally {
        res.off('close', onClientClose);
      }

      if (clientDisconnected) {
        await this.saveStoppedMessage(sessionId, fullAnswer);
        return;
      }

      const assistantMessage = new this.chatMessageModel({
        sessionId,
        role: MessageRole.ASSISTANT,
        content: fullAnswer,
        citations,
        language,
        status,
        practiceArea,
        lawyers,
        bookingDraft,
        links,
        tokenUsage,
        thinkingLevelId: thinkingLevel.id,
        thinkingLevelLabelVi: thinkingLevel.labelVi,
        thinkingLevelLabelEn: thinkingLevel.labelEn,
        responseTimeMs: Date.now() - startedAt,
        requestId,
      });
      const savedMessage = await assistantMessage.save();
      // Background, never awaited — see ChatHistoryMemoryService.
      this.historyMemory.scheduleSummary(
        sessionId,
        userId,
        language,
        geminiProvider,
      );
      await this.chatSessionService.addTokenUsage(sessionId, tokenUsage);
      await this.userService.recordTokenUsage(userId, tokenUsage.totalTokens);

      res.write(
        formatSseEvent({
          type: 'message_saved',
          messageId: String(savedMessage._id),
          status,
          language,
          practiceArea,
          lawyers,
          bookingDraft,
          links,
        }),
      );

      if (isFirstMessage) {
        await this.streamRenameSession(
          sessionId,
          userId,
          question,
          fullAnswer,
          language,
          geminiProvider,
          geminiModel,
          res,
        );
      }
    } catch (error) {
      // upstream.destroy() usually makes the for-await above throw
      // instead of ending gracefully — this is still "the user actively
      // stopped it", not a real failure.
      if (clientDisconnected) {
        await this.saveStoppedMessage(sessionId, fullAnswer);
        return;
      }

      this.logger.error(`AI stream failed for session ${sessionId}: ${error}`);

      const aiUnavailableMessage = getAiUnavailableMessage();
      const fallbackMessage = new this.chatMessageModel({
        sessionId,
        role: MessageRole.ASSISTANT,
        content: aiUnavailableMessage,
        status: 'error',
      });
      const savedFallback = await fallbackMessage.save();

      res.write(formatSseEvent({ type: 'chunk', text: aiUnavailableMessage }));
      res.write(
        formatSseEvent({
          type: 'message_saved',
          messageId: String(savedFallback._id),
          status: 'error',
        }),
      );
    } finally {
      if (!clientDisconnected) {
        res.write(formatSseEvent({ type: 'end' }));
      }
    }
  }

  // Saves exactly the text streamed back up to when the user hit Stop, so
  // reloading the session still shows the exact same partial answer — no
  // citations (the AI service only sends them after the answer stream
  // finishes, which never arrived) and no token usage added (there are
  // no accurate figures for a turn cut short).
  private async saveStoppedMessage(
    sessionId: number,
    partialAnswer: string,
  ): Promise<void> {
    // Stopped before receiving any text at all (e.g. hitting Stop right
    // after sending) — nothing to save, avoids creating an empty answer
    // bubble in history.
    if (!partialAnswer.trim()) return;

    await new this.chatMessageModel({
      sessionId,
      role: MessageRole.ASSISTANT,
      content: partialAnswer,
    }).save();
  }

  // Similar to renameSessionFromFirstExchange but relays the title being
  // typed out (a title chunk) to the client in real time, then PATCHes
  // the final name once the AI finishes generating it. An error here is
  // never rethrown — it must not break the main answer flow that's
  // already been relayed.
  private async streamRenameSession(
    sessionId: number,
    userId: number,
    question: string,
    answer: string,
    language: string,
    geminiProvider: GeminiProvider,
    geminiModel: string,
    res: Response,
  ): Promise<void> {
    try {
      const upstream = await this.aiService.generateTitleStream(
        question,
        answer,
        language,
        geminiProvider,
        geminiModel,
      );

      let title = '';
      let tokenUsage: TokenUsage = {
        promptTokens: 0,
        answerTokens: 0,
        thinkingTokens: 0,
        totalTokens: 0,
        embeddingCharacters: 0,
      };

      for await (const event of parseSseStream<AiStreamEvent>(upstream)) {
        if (event.type === 'chunk') {
          title += event.text;
          res.write(formatSseEvent({ type: 'title_chunk', text: event.text }));
        } else if (event.type === 'done' && event.token_usage) {
          tokenUsage = toMongoTokenUsage(event.token_usage);
        }
      }

      const cleanTitle = title.trim().replace(/^["']|["']$/g, '');

      if (cleanTitle) {
        await this.chatSessionService.updateSession(sessionId, userId, {
          title: cleanTitle,
        });
        res.write(formatSseEvent({ type: 'title_done', title: cleanTitle }));
      }

      await this.chatSessionService.addTokenUsage(sessionId, tokenUsage);
      await this.userService.recordTokenUsage(userId, tokenUsage.totalTokens);
    } catch (error) {
      this.logger.error(
        `Session title stream failed for session ${sessionId}: ${error}`,
      );
    }
  }

  // The active practice areas, sent with every question so the AI service
  // can tag which one it belongs to (see AskResult.practice_area).
  // Every question carries the asker's name and role, read from the
  // account and never from the request, so "tôi là luật sư…" typed by a
  // client changes nothing. A lawyer's or an admin's question also goes
  // with a data token, so the AI can read the lawyer's own consultations,
  // clients and earnings, or the admin's platform figures, to answer it
  // (staff-ai-assistant.md §4). A client's question carries none.
  private async askerContext(userId: number): Promise<AskAsker | null> {
    const user = await this.userService.findOne(userId);
    if (!user) return null;
    return {
      name: user.name,
      persona: !isDataRole(user.role)
        ? 'client'
        : user.role === Role.ADMIN
          ? 'admin'
          : 'lawyer',
      dataToken: isDataRole(user.role)
        ? this.dataTokens.sign(user.id, user.role)
        : null,
    };
  }

  private async getAskPracticeAreas(): Promise<AskPracticeArea[]> {
    const areas = await this.practiceAreaService.findActive();
    return areas.map(({ slug, name }) => ({ slug, name }));
  }

  private async replyWithAi(
    sessionId: number,
    userId: number,
    question: string,
    history: AskChatTurn[],
    historySummary: string | null,
    isFirstMessage: boolean,
    thinkingLevel: ThinkingLevel,
    geminiProvider: GeminiProvider,
    geminiModel: string,
    practiceAreas: AskPracticeArea[],
    asker: AskAsker | null,
    attachments?: AskAttachment[],
  ) {
    const startedAt = Date.now();
    try {
      const aiResult = await this.aiService.ask(
        question,
        history,
        thinkingLevel.targetWords,
        thinkingLevel.maxOutputTokens,
        thinkingLevel.styleKey,
        attachments,
        geminiProvider,
        geminiModel,
        practiceAreas,
        historySummary,
        asker,
        thinkingLevel.geminiThinkingLevel,
      );
      const tokenUsage = toMongoTokenUsage(aiResult.token_usage);

      const assistantMessage = new this.chatMessageModel({
        sessionId,
        role: MessageRole.ASSISTANT,
        content: aiResult.answer,
        citations: aiResult.citations,
        language: aiResult.language,
        status: aiResult.status,
        practiceArea: aiResult.practice_area ?? null,
        lawyers: aiResult.lawyers?.length ? aiResult.lawyers : null,
        bookingDraft: toChatBookingDraft(aiResult.booking),
        links: toChatLinks(aiResult.links),
        tokenUsage,
        thinkingLevelId: thinkingLevel.id,
        thinkingLevelLabelVi: thinkingLevel.labelVi,
        thinkingLevelLabelEn: thinkingLevel.labelEn,
        responseTimeMs: Date.now() - startedAt,
        requestId: aiResult.request_id ?? null,
      });

      const savedMessage = await assistantMessage.save();
      // Background, never awaited — see ChatHistoryMemoryService.
      this.historyMemory.scheduleSummary(
        sessionId,
        userId,
        aiResult.language,
        geminiProvider,
      );
      await this.chatSessionService.addTokenUsage(sessionId, tokenUsage);
      await this.userService.recordTokenUsage(userId, tokenUsage.totalTokens);

      if (isFirstMessage) {
        await this.renameSessionFromFirstExchange(
          sessionId,
          userId,
          question,
          aiResult.answer,
          aiResult.language,
          geminiProvider,
          geminiModel,
        );
      }

      return savedMessage;
    } catch (error) {
      this.logger.error(
        `AI service call failed for session ${sessionId}: ${error}`,
      );

      const fallbackMessage = new this.chatMessageModel({
        sessionId,
        role: MessageRole.ASSISTANT,
        content: getAiUnavailableMessage(),
        status: 'error',
      });

      return fallbackMessage.save();
    }
  }

  // A chat session's name at creation is just the first few words of the
  // question (set temporarily on the FE) — once the first question-answer
  // pair exists, ask the AI to rename it to something more on-topic. An
  // error here must not block the main answer flow, just keep the
  // temporary name if it fails.
  private async renameSessionFromFirstExchange(
    sessionId: number,
    userId: number,
    question: string,
    answer: string,
    language: string,
    geminiProvider: GeminiProvider,
    geminiModel: string,
  ): Promise<void> {
    try {
      const result = await this.aiService.generateTitle(
        question,
        answer,
        language,
        geminiProvider,
        geminiModel,
      );

      if (result.title?.trim()) {
        await this.chatSessionService.updateSession(sessionId, userId, {
          title: result.title.trim(),
        });
      }

      const tokenUsage = toMongoTokenUsage(result.token_usage);
      await this.chatSessionService.addTokenUsage(sessionId, tokenUsage);
      await this.userService.recordTokenUsage(userId, tokenUsage.totalTokens);
    } catch (error) {
      this.logger.error(
        `Session title generation failed for session ${sessionId}: ${error}`,
      );
    }
  }
}
