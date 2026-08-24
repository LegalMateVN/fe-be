import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Response } from 'express';
import { Model } from 'mongoose';
import {
  AiService,
  AskChatTurn,
  TokenUsage as AiTokenUsage,
} from '../ai/ai.service';
import { ChatSessionService } from '../chat-session/chat-session.service';
import { formatSseEvent, parseSseStream } from '../../global/sse';
import { ChatMessage, TokenUsage } from './schemas/chat-message.schema';
import { CreateMessageDto, MessageRole } from './dto/create-message.dto';

// AI service trả token_usage dạng snake_case (JSON thô từ FastAPI) — đổi
// sang camelCase cho khớp field trong ChatMessage schema/ChatSession entity.
const toMongoTokenUsage = (usage: AiTokenUsage): TokenUsage => ({
  promptTokens: usage.prompt_tokens,
  completionTokens: usage.completion_tokens,
  totalTokens: usage.total_tokens,
  embeddingCharacters: usage.embedding_characters,
});

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// "Điều 1" không được coi là match trong "Điều 10"/"Điều 12" — chặn bằng
// cách đòi hỏi ký tự theo sau không phải là 1 chữ số nữa.
const isReferencedIn = (answer: string, value: unknown): boolean => {
  if (typeof value !== 'string' || !value.trim()) return false;

  const pattern = new RegExp(`${escapeRegExp(value)}(?!\\d)`, 'i');
  return pattern.test(answer);
};

// AI service trả nguyên top-K citation retrieval được (xem retrieval_top_k)
// cho MỌI câu hỏi, kể cả những citation model không thực sự dùng để trả
// lời — lưu nguyên cả top-K vào Mongo cho mỗi tin nhắn sẽ phình dữ liệu
// không cần thiết (mỗi citation kèm full nội dung chunk luật). Không đổi gì
// bên AI service (giữ nguyên answer/logic sinh câu trả lời), nên suy luận
// lại citation nào thực sự được dùng bằng cách đối chiếu Điều/văn bản của
// nó có được nhắc nguyên văn trong câu trả lời hay không — văn phong pháp
// lý luôn nêu "Điều N"/tên văn bản khi trích dẫn, đây là quy ước tự nhiên
// của model, không phải điều kiện ta áp đặt thêm.
const selectUsedCitations = (
  answer: string,
  citations: Record<string, any>[],
): Record<string, any>[] =>
  citations.filter((citation) =>
    // article là định danh cụ thể nhất nên ưu tiên tuyệt đối khi có — chỉ rơi
    // về so tên văn bản (định danh chung chung hơn, dễ trùng giữa nhiều
    // citation cùng văn bản) khi citation không có article để so.
    citation.article
      ? isReferencedIn(answer, citation.article)
      : isReferencedIn(answer, citation.document_title),
  );

const HISTORY_LIMIT = 10;
const MESSAGES_PAGE_SIZE = 30;

export interface GetSessionMessagesResult {
  messages: ChatMessage[];
  // _id của message cũ nhất trong trang này — truyền lại làm cursor để lấy
  // trang cũ hơn tiếp theo. null nghĩa là đã lấy tới message đầu tiên.
  nextCursor: string | null;
}
const AI_UNAVAILABLE_MESSAGE =
  'Hệ thống AI đang gặp sự cố, vui lòng thử lại sau.';

@Injectable()
export class ChatMessagesService {
  private readonly logger = new Logger(ChatMessagesService.name);

  constructor(
    private readonly chatSessionService: ChatSessionService,
    private readonly aiService: AiService,
    @InjectModel(ChatMessage.name)
    private readonly chatMessageModel: Model<ChatMessage>,
  ) {}

  // Lazy-load: mặc định trả về trang MỚI NHẤT (người dùng luôn quan tâm
  // cuối hội thoại trước), FE cuộn lên đầu mới gọi tiếp với cursor để lấy
  // các message cũ hơn. Dùng cursor theo _id (ObjectId Mongo tự sắp theo
  // thời gian tạo) thay vì skip/limit — skip sẽ ngày càng chậm khi lịch sử
  // dài vì Mongo vẫn phải duyệt qua hết các document bị skip.
  async getSessionMessages(
    sessionId: number,
    userId: number,
    cursor?: string,
    limit: number = MESSAGES_PAGE_SIZE,
  ): Promise<GetSessionMessagesResult> {
    await this.chatSessionService.getSessionForUser(sessionId, userId);

    // TODO(tạm thời): delay giả để test UI loading khi lazy-load trang cũ
    // hơn — xoá dòng này khi test xong, không dùng cho lần load trang đầu.
    if (cursor) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    const filter = cursor
      ? { sessionId, _id: { $lt: cursor } }
      : { sessionId };

    // Lấy dư 1 document để biết còn trang cũ hơn hay không, khỏi phải đếm
    // tổng số message riêng.
    const page = await this.chatMessageModel
      .find(filter)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .exec();

    const hasMore = page.length > limit;
    const messages = (hasMore ? page.slice(0, limit) : page).reverse();

    return {
      messages,
      nextCursor: hasMore ? String(messages[0]._id) : null,
    };
  }

  async addMessage(
    sessionId: number,
    userId: number,
    createMessageDto: CreateMessageDto,
  ) {
    await this.chatSessionService.getSessionForUser(sessionId, userId);

    const history = await this.getRecentHistory(sessionId);

    const userMessage = new this.chatMessageModel({
      sessionId,
      role: createMessageDto.role,
      content: createMessageDto.content,
    });
    await userMessage.save();

    await this.chatSessionService.touchSession(sessionId);

    if (createMessageDto.role !== MessageRole.USER) {
      return userMessage;
    }

    const isFirstMessage = history.length === 0;

    return this.replyWithAi(
      sessionId,
      userId,
      createMessageDto.content,
      history,
      isFirstMessage,
    );
  }

  // Biến thể streaming của addMessage(): tin nhắn user vẫn lưu như cũ, nhưng
  // câu trả lời AI được relay từng chunk qua SSE thay vì đợi xong toàn bộ rồi
  // mới trả 1 lần. `res` do controller mở sẵn (đã set header text/event-stream).
  async addMessageStream(
    sessionId: number,
    userId: number,
    createMessageDto: CreateMessageDto,
    res: Response,
  ): Promise<void> {
    await this.chatSessionService.getSessionForUser(sessionId, userId);

    const history = await this.getRecentHistory(sessionId);

    const userMessage = new this.chatMessageModel({
      sessionId,
      role: createMessageDto.role,
      content: createMessageDto.content,
    });
    await userMessage.save();

    await this.chatSessionService.touchSession(sessionId);

    if (createMessageDto.role !== MessageRole.USER) {
      res.write(formatSseEvent({ type: 'end' }));
      return;
    }

    const isFirstMessage = history.length === 0;

    await this.streamAiReply(
      sessionId,
      userId,
      createMessageDto.content,
      history,
      isFirstMessage,
      res,
    );
  }

  private async streamAiReply(
    sessionId: number,
    userId: number,
    question: string,
    history: AskChatTurn[],
    isFirstMessage: boolean,
    res: Response,
  ): Promise<void> {
    let citations: Record<string, any>[] = [];
    let fullAnswer = '';
    let status = 'answered';
    let tokenUsage: TokenUsage = {
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      embeddingCharacters: 0,
    };

    try {
      const upstream = await this.aiService.askStream(question, history);

      for await (const event of parseSseStream(upstream)) {
        if (event.type === 'citations') {
          citations = event.citations;
          res.write(formatSseEvent({ type: 'citations', citations }));
        } else if (event.type === 'chunk') {
          fullAnswer += event.text;
          res.write(formatSseEvent({ type: 'chunk', text: event.text }));
        } else if (event.type === 'done') {
          status = event.status;
          if (event.token_usage) {
            tokenUsage = toMongoTokenUsage(event.token_usage);
          }
        }
      }

      const assistantMessage = new this.chatMessageModel({
        sessionId,
        role: MessageRole.ASSISTANT,
        content: fullAnswer,
        citations: selectUsedCitations(fullAnswer, citations),
        tokenUsage,
      });
      const savedMessage = await assistantMessage.save();
      await this.chatSessionService.addTokenUsage(sessionId, tokenUsage);

      res.write(
        formatSseEvent({
          type: 'message_saved',
          messageId: String(savedMessage._id),
          status,
        }),
      );

      if (isFirstMessage) {
        await this.streamRenameSession(sessionId, userId, question, fullAnswer, res);
      }
    } catch (error) {
      this.logger.error(
        `AI stream failed for session ${sessionId}: ${error}`,
      );

      const fallbackMessage = new this.chatMessageModel({
        sessionId,
        role: MessageRole.ASSISTANT,
        content: AI_UNAVAILABLE_MESSAGE,
      });
      const savedFallback = await fallbackMessage.save();

      res.write(formatSseEvent({ type: 'chunk', text: AI_UNAVAILABLE_MESSAGE }));
      res.write(
        formatSseEvent({
          type: 'message_saved',
          messageId: String(savedFallback._id),
          status: 'error',
        }),
      );
    } finally {
      res.write(formatSseEvent({ type: 'end' }));
    }
  }

  // Tương tự renameSessionFromFirstExchange nhưng relay tên đang gõ (title
  // chunk) sang client theo thời gian thực, rồi mới PATCH tên chính thức khi
  // AI sinh xong. Lỗi ở đây không ném ra ngoài — không được làm hỏng luồng
  // trả lời chính đã relay xong.
  private async streamRenameSession(
    sessionId: number,
    userId: number,
    question: string,
    answer: string,
    res: Response,
  ): Promise<void> {
    try {
      const upstream = await this.aiService.generateTitleStream(
        question,
        answer,
      );

      let title = '';
      let tokenUsage: TokenUsage = {
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        embeddingCharacters: 0,
      };

      for await (const event of parseSseStream(upstream)) {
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
    } catch (error) {
      this.logger.error(
        `Session title stream failed for session ${sessionId}: ${error}`,
      );
    }
  }

  private async getRecentHistory(sessionId: number): Promise<AskChatTurn[]> {
    const messages = await this.chatMessageModel
      .find({ sessionId })
      .sort({ createdAt: -1 })
      .limit(HISTORY_LIMIT)
      .exec();

    return messages
      .reverse()
      .map((message) => ({
        role: message.role as 'user' | 'assistant',
        content: message.content,
      }));
  }

  private async replyWithAi(
    sessionId: number,
    userId: number,
    question: string,
    history: AskChatTurn[],
    isFirstMessage: boolean,
  ) {
    try {
      const aiResult = await this.aiService.ask(question, history);
      const tokenUsage = toMongoTokenUsage(aiResult.token_usage);

      const assistantMessage = new this.chatMessageModel({
        sessionId,
        role: MessageRole.ASSISTANT,
        content: aiResult.answer,
        citations: selectUsedCitations(aiResult.answer, aiResult.citations),
        tokenUsage,
      });

      const savedMessage = await assistantMessage.save();
      await this.chatSessionService.addTokenUsage(sessionId, tokenUsage);

      if (isFirstMessage) {
        await this.renameSessionFromFirstExchange(
          sessionId,
          userId,
          question,
          aiResult.answer,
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
        content: AI_UNAVAILABLE_MESSAGE,
      });

      return fallbackMessage.save();
    }
  }

  // Tên phiên chat lúc tạo chỉ là vài từ đầu câu hỏi (đặt tạm ở FE) — sau khi
  // có cặp hỏi/đáp đầu tiên, nhờ AI đặt lại tên cho đúng chủ đề hơn. Lỗi ở
  // đây không được chặn luồng trả lời chính, cứ giữ tên tạm nếu thất bại.
  private async renameSessionFromFirstExchange(
    sessionId: number,
    userId: number,
    question: string,
    answer: string,
  ): Promise<void> {
    try {
      const result = await this.aiService.generateTitle(question, answer);

      if (result.title?.trim()) {
        await this.chatSessionService.updateSession(sessionId, userId, {
          title: result.title.trim(),
        });
      }

      await this.chatSessionService.addTokenUsage(
        sessionId,
        toMongoTokenUsage(result.token_usage),
      );
    } catch (error) {
      this.logger.error(
        `Session title generation failed for session ${sessionId}: ${error}`,
      );
    }
  }
}
