import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AiService, AskChatTurn } from '../ai/ai.service';
import { ChatSessionService } from '../chat-session/chat-session.service';
import { GeminiProvider } from '../gemini-provider/enums/gemini-provider.enum';
import { UserService } from '../user/user.service';
import { ChatMessage } from './schemas/chat-message.schema';

// The AI's memory of a chat session (ai repo, ai-upgrade-plan.md Phần 2):
//
//   [rolling summary of older turns]  <- ChatSession.historySummary
//   [recent question/answer pairs]    <- sent verbatim as `history`
//   [current question]
//
// After each answer, once at least SUMMARY_MIN_PAIRS pairs have left the
// recent window without being summarized, the AI service folds them into
// the summary in the background (POST /summarize-history). Batching 2
// pairs per call halves the summary calls; the price is that one pair may
// sit between the window and the summary for a turn, so `history` carries
// every pair the summary doesn't cover yet (the AI service keeps one such
// pending pair on top of its window — chat_history_pending_pairs).

const DEFAULT_WINDOW_PAIRS = 3;
const DEFAULT_SUMMARY_MIN_PAIRS = 2;
// Pairs folded in one summary call at most — an old session (from before
// this feature) catches up a chunk per answer instead of sending its whole
// past in one prompt.
const MAX_PAIRS_PER_SUMMARY = 10;
// Matches settings.full_history_summary_max_turns in the ai repo — see
// buildAskHistory's whole-conversation branch.
const FULL_HISTORY_SUMMARY_LIMIT = 40;
// Answers that are not real content: the AI service was down or failed.
const ERROR_STATUSES = new Set(['error', 'service_unavailable']);

export type HistoryMessage = Pick<
  ChatMessage,
  'role' | 'content' | 'attachments' | 'citations' | 'status'
> & { _id: unknown };

export interface AskHistory {
  history: AskChatTurn[];
  historySummary: string | null;
}

export interface SummaryPlan {
  // The messages to fold into the summary, oldest first.
  messages: HistoryMessage[];
  // _id of the last of them — the new ChatSession.summarizedUpToMessageId.
  upToMessageId: string;
}

export function toAskChatTurn(message: HistoryMessage): AskChatTurn {
  return {
    role: message.role as 'user' | 'assistant',
    content: message.content,
    // Resend this past turn's attachments (if any) — see the
    // AskChatTurn.attachments comment for why: without this, a follow-up
    // question in the same session that doesn't re-attach the file has no
    // way to see it again.
    attachments: message.attachments?.length
      ? message.attachments.map((attachment) => ({
          objectKey: attachment.objectKey,
          fileName: attachment.fileName,
          mimeType: attachment.mimeType,
          extractedText: attachment.extractedText ?? undefined,
        }))
      : undefined,
    // Resend this past turn's citations (if any) — see the
    // AskChatTurn.citations comment: a later reformat-only turn needs these
    // to re-attach sources to the markers it copies forward.
    citations: message.citations?.length ? message.citations : undefined,
    // Resend this past answer's status (if any) — see AskChatTurn.status.
    status: message.status ?? undefined,
  };
}

// Index of the first message of each question/answer pair: every user
// message starts one. Messages before the first user message (an answer
// whose question is older) belong to no pair.
function pairStarts(messages: HistoryMessage[]): number[] {
  const starts: number[] = [];
  messages.forEach((message, index) => {
    if (message.role === 'user') starts.push(index);
  });
  return starts;
}

// The last `pairs` pairs of `messages` (oldest first), never starting with
// an answer whose question was cut off.
export function lastPairs(
  messages: HistoryMessage[],
  pairs: number,
): HistoryMessage[] {
  const starts = pairStarts(messages);
  if (!starts.length || pairs <= 0) return [];
  const from = starts[Math.max(0, starts.length - pairs)];
  return messages.slice(from);
}

// Which messages to fold into the summary now, given the session's
// messages AFTER summarizedUpToMessageId (oldest first). Null when fewer
// than minPairs pairs have left the window. If `messages` is only the
// first part of what's there (a capped read), the window is even later,
// so treating the end of `messages` as the end of the session only ever
// summarizes less, never a pair that is still in the window.
export function planHistorySummary(
  messages: HistoryMessage[],
  windowPairs: number,
  minPairs: number,
  maxPairs: number = MAX_PAIRS_PER_SUMMARY,
): SummaryPlan | null {
  const starts = pairStarts(messages);
  const outOfWindow = starts.length - windowPairs;
  if (outOfWindow < minPairs) return null;

  const take = Math.min(outOfWindow, maxPairs);
  // Everything before the first pair still kept: stray messages before the
  // first question included, so nothing is skipped forever.
  const end = starts[take];
  const folded = messages.slice(0, end);
  return {
    messages: folded,
    upToMessageId: String(folded[folded.length - 1]._id),
  };
}

@Injectable()
export class ChatHistoryMemoryService {
  private readonly logger = new Logger(ChatHistoryMemoryService.name);
  private readonly windowPairs: number;
  private readonly summaryMinPairs: number;
  // Sessions with a summary call in flight on this instance — a second
  // answer in the same session finishing meanwhile skips instead of
  // summarizing the same turns twice; its turns are picked up by the next
  // run. (Across instances, saveHistorySummary's compare-and-set keeps the
  // first writer.)
  private readonly running = new Set<number>();

  constructor(
    private readonly chatSessionService: ChatSessionService,
    private readonly aiService: AiService,
    private readonly userService: UserService,
    configService: ConfigService,
    @InjectModel(ChatMessage.name)
    private readonly chatMessageModel: Model<ChatMessage>,
  ) {
    this.windowPairs = positiveInt(
      configService.get<string>('AI_HISTORY_WINDOW_PAIRS'),
      DEFAULT_WINDOW_PAIRS,
    );
    this.summaryMinPairs = positiveInt(
      configService.get<string>('AI_HISTORY_SUMMARY_MIN_PAIRS'),
      DEFAULT_SUMMARY_MIN_PAIRS,
    );
  }

  // The memory sent with a question: the session's summary and the pairs
  // it doesn't cover yet (at most window + the pairs one batch can leave
  // pending).
  //
  // A question that needs the whole conversation — a recap ("tóm tắt cả
  // cuộc trò chuyện") or a pointer at an older answer ("dịch câu trả lời
  // đầu tiên") — reads the last FULL_HISTORY_SUMMARY_LIMIT messages word
  // for word instead: the summary is lossy and written in the background,
  // so it can lag behind fast questions and drop whole topics from a
  // recap, and an older answer can't be re-presented from it. The summary
  // still goes along when the session is longer than that, to stand for
  // the part left out.
  async buildAskHistory(
    sessionId: number,
    wholeConversation: boolean,
  ): Promise<AskHistory> {
    const { historySummary, summarizedUpToMessageId } =
      await this.chatSessionService.getHistoryMemory(sessionId);

    if (wholeConversation) {
      const messages = await this.findLatest(
        { sessionId },
        FULL_HISTORY_SUMMARY_LIMIT + 1,
      );
      const complete = messages.length <= FULL_HISTORY_SUMMARY_LIMIT;
      return {
        history: (complete ? messages : messages.slice(1)).map(toAskChatTurn),
        historySummary: complete ? null : historySummary || null,
      };
    }

    const pairs = this.windowPairs + this.summaryMinPairs - 1;
    const filter = summarizedUpToMessageId
      ? { sessionId, _id: { $gt: summarizedUpToMessageId } }
      : { sessionId };
    // A pair is usually 2 messages; a few spare cover stopped answers and
    // questions saved without one.
    const messages = await this.findLatest(filter, pairs * 2 + 4);

    return {
      history: lastPairs(messages, pairs).map(toAskChatTurn),
      historySummary: historySummary || null,
    };
  }

  // Fire-and-forget: called right after an answer is saved and never
  // awaited on the answer path. Never throws.
  scheduleSummary(
    sessionId: number,
    userId: number,
    language: string | null,
    geminiProvider?: GeminiProvider,
  ): void {
    void this.summarize(sessionId, userId, language, geminiProvider).catch(
      (error: unknown) => {
        this.logger.error(
          `History summary failed for session ${sessionId}: ${String(error)}`,
        );
      },
    );
  }

  // Exposed for tests; use scheduleSummary on the answer path. Resolves to
  // true when a new summary was saved.
  async summarize(
    sessionId: number,
    userId: number,
    language: string | null,
    geminiProvider?: GeminiProvider,
  ): Promise<boolean> {
    if (this.running.has(sessionId)) return false;
    this.running.add(sessionId);
    try {
      const { historySummary, summarizedUpToMessageId } =
        await this.chatSessionService.getHistoryMemory(sessionId);

      const filter = summarizedUpToMessageId
        ? { sessionId, _id: { $gt: summarizedUpToMessageId } }
        : { sessionId };
      const messages = await this.chatMessageModel
        .find(filter)
        .sort({ _id: 1 })
        .limit((MAX_PAIRS_PER_SUMMARY + this.windowPairs) * 2 + 4)
        .exec();

      const plan = planHistorySummary(
        messages,
        this.windowPairs,
        this.summaryMinPairs,
      );
      if (!plan) return false;

      const turns = plan.messages
        .filter(
          (message) =>
            message.content.trim() &&
            !(message.status && ERROR_STATUSES.has(message.status)),
        )
        .map((message) => ({
          role: message.role as 'user' | 'assistant',
          content: message.content,
        }));

      const result = await this.aiService.summarizeHistory(
        historySummary,
        turns,
        language ?? undefined,
        geminiProvider,
      );
      const summary = result.summary?.trim();
      if (!summary) return false;

      const saved = await this.chatSessionService.saveHistorySummary(
        sessionId,
        summary,
        plan.upToMessageId,
        summarizedUpToMessageId,
      );
      if (!saved) {
        this.logger.warn(
          `History summary for session ${sessionId} skipped: summarized meanwhile elsewhere`,
        );
        return false;
      }

      const usage = result.token_usage;
      if (usage) {
        const tokenUsage = {
          promptTokens: usage.prompt_tokens,
          answerTokens: usage.answer_tokens,
          thinkingTokens: usage.thinking_tokens,
          totalTokens: usage.total_tokens,
        };
        await this.chatSessionService.addTokenUsage(sessionId, tokenUsage);
        await this.userService.recordTokenUsage(userId, usage.total_tokens);
      }
      return true;
    } finally {
      this.running.delete(sessionId);
    }
  }

  private async findLatest(
    filter: Record<string, unknown>,
    limit: number,
  ): Promise<HistoryMessage[]> {
    const messages = await this.chatMessageModel
      .find(filter)
      .sort({ _id: -1 })
      .limit(limit)
      .exec();
    return messages.reverse();
  }
}

function positiveInt(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}
