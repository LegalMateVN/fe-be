import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Response } from 'express';
import { Model } from 'mongoose';
import {
  AiService,
  AskAttachment,
  AskChatTurn,
  Citation,
  TokenUsage as AiTokenUsage,
} from '../ai/ai.service';
import { ChatSessionService } from '../chat-session/chat-session.service';
import { GeminiProvider } from '../gemini-provider/enums/gemini-provider.enum';
import { GeminiProviderService } from '../gemini-provider/gemini-provider.service';
import { ThinkingLevel } from '../thinking-level/entities/thinking-level.entity';
import { ThinkingLevelService } from '../thinking-level/thinking-level.service';
import { formatSseEvent, parseSseStream } from '../../global/sse';
import { t } from '../../i18n/messages';
import { ChatAttachmentService } from './chat-attachment.service';
import { ChatMessage, TokenUsage } from './schemas/chat-message.schema';
import { CreateMessageDto, MessageRole } from './dto/create-message.dto';

// AI service trả token_usage dạng snake_case (JSON thô từ FastAPI) — đổi
// sang camelCase cho khớp field trong ChatMessage schema/ChatSession entity.
const toMongoTokenUsage = (usage: AiTokenUsage): TokenUsage => ({
  promptTokens: usage.prompt_tokens,
  answerTokens: usage.answer_tokens,
  thinkingTokens: usage.thinking_tokens,
  totalTokens: usage.total_tokens,
  embeddingCharacters: usage.embedding_characters,
});

const HISTORY_LIMIT = 10;
const MESSAGES_PAGE_SIZE = 30;

export interface GetSessionMessagesResult {
  messages: ChatMessage[];
  // _id của message cũ nhất trong trang này — truyền lại làm cursor để lấy
  // trang cũ hơn tiếp theo. null nghĩa là đã lấy tới message đầu tiên.
  nextCursor: string | null;
}
// Hàm chứ không phải const — phải đọc t() TẠI THỜI ĐIỂM xảy ra lỗi (trong
// request) để lấy đúng locale của người dùng, không phải lúc module được nạp.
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

    // PHẢI commit (move ra khỏi staging) TRƯỚC KHI lưu message/gọi AI service
    // — xem giải thích đầy đủ ở ChatAttachmentService.commitAttachments. Có
    // thể ném BadRequestException (file hết hạn) hoặc ForbiddenException
    // (objectKey không hợp lệ) — để văng thẳng lên controller, KHÔNG lưu
    // message rỗng/dở dang khi việc này thất bại.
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

    const isFirstMessage = history.length === 0;
    // 2 lookup độc lập (không cái nào phụ thuộc kết quả cái kia) — chạy song
    // song thay vì tuần tự để đỡ vài chục ms trước khi gọi AI service, xem
    // latency-optimization-notes.md ở repo "ai" (phần backend chỉ đóng góp
    // rất nhỏ so với AI service, nhưng đây là win an toàn, không đánh đổi gì).
    const [thinkingLevel, { provider: geminiProvider, model: geminiModel }] =
      await Promise.all([
        this.thinkingLevelService.resolveForRequest(
          createMessageDto.thinkingLevelId,
        ),
        this.geminiProviderService.getCurrentConfig(),
      ]);

    return this.replyWithAi(
      sessionId,
      userId,
      createMessageDto.content,
      history,
      isFirstMessage,
      thinkingLevel,
      geminiProvider,
      geminiModel,
      attachments,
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

    // Xem chú thích tương ứng ở addMessage() — cùng lý do, cùng cách xử lý.
    // Lỗi ở đây ném ra NGOÀI hàm này (controller bắt, relay qua SSE event
    // "error" — xem ChatMessagesController.addMessageStream), không rơi vào
    // nhánh catch bên trong streamAiReply.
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

    // Báo FE objectKey THẬT (đã move sang CHAT_ATTACHMENT_COMMITTED_PREFIX ở
    // commitAttachments trên) của các file vừa gửi — bong bóng user message
    // FE vừa thêm optimistic vào state vẫn còn objectKey staging gốc lúc
    // đính kèm (xem chat-store.ts::sendMessage), nên nếu không báo lại, mọi
    // lần xem/tải file đó trong phiên hiện tại (không reload) sẽ gọi nhầm
    // objectKey đã bị move đi, ra lỗi NoSuchKey.
    if (attachments?.length) {
      res.write(formatSseEvent({ type: 'attachments', attachments }));
    }

    if (createMessageDto.role !== MessageRole.USER) {
      res.write(formatSseEvent({ type: 'end' }));
      return;
    }

    const isFirstMessage = history.length === 0;
    // 2 lookup độc lập (không cái nào phụ thuộc kết quả cái kia) — chạy song
    // song thay vì tuần tự để đỡ vài chục ms trước khi gọi AI service, xem
    // latency-optimization-notes.md ở repo "ai" (phần backend chỉ đóng góp
    // rất nhỏ so với AI service, nhưng đây là win an toàn, không đánh đổi gì).
    const [thinkingLevel, { provider: geminiProvider, model: geminiModel }] =
      await Promise.all([
        this.thinkingLevelService.resolveForRequest(
          createMessageDto.thinkingLevelId,
        ),
        this.geminiProviderService.getCurrentConfig(),
      ]);

    await this.streamAiReply(
      sessionId,
      userId,
      createMessageDto.content,
      history,
      isFirstMessage,
      thinkingLevel,
      geminiProvider,
      geminiModel,
      res,
      attachments,
    );
  }

  private async streamAiReply(
    sessionId: number,
    userId: number,
    question: string,
    history: AskChatTurn[],
    isFirstMessage: boolean,
    thinkingLevel: ThinkingLevel,
    geminiProvider: GeminiProvider,
    geminiModel: string,
    res: Response,
    attachments?: AskAttachment[],
  ): Promise<void> {
    let citations: Citation[] = [];
    let fullAnswer = '';
    let status = 'answered';
    let language = 'Vietnamese';
    let tokenUsage: TokenUsage = {
      promptTokens: 0,
      answerTokens: 0,
      thinkingTokens: 0,
      totalTokens: 0,
      embeddingCharacters: 0,
    };
    // Bật lên khi client (nút Dừng ở FE, hoặc đóng tab) ngắt kết nối giữa
    // chừng — dùng để: (1) huỷ upstream sang AI service thay vì đọc tiếp vô
    // ích, (2) không ghi tiếp vào res đã đóng, (3) rẽ sang lưu câu trả lời
    // dở dang thay vì coi đây là lỗi hệ thống.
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
      );

      const onClientClose = () => {
        // 'close' của Node bắn cả khi response đã hoàn tất bình thường (không
        // chỉ lúc bị ngắt sớm), và có thể bắn muộn — sau khi hàm này đã
        // return, lúc controller đã gọi res.end() và socket mới thực sự đóng
        // (vd trình duyệt đóng tab, keep-alive hết hạn). res.writableEnded
        // chỉ true SAU khi ta chủ động gọi res.end() — nên đây là cách phân
        // biệt đáng tin cậy: false ở thời điểm này nghĩa là kết nối chết
        // TRƯỚC khi ta kịp hoàn tất, tức bị dừng thật.
        if (res.writableEnded) return;
        clientDisconnected = true;
        upstream.destroy();
      };
      res.on('close', onClientClose);

      try {
        for await (const event of parseSseStream(upstream)) {
          if (event.type === 'status') {
            // Chỉ relay nguyên văn cho FE hiện tạm (vd "Đang đọc tệp đính
            // kèm...") trong lúc chờ OCR/parse — không lưu vào DB, không ảnh
            // hưởng fullAnswer/citations.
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
            status = event.status;
            if (event.language) {
              language = event.language;
            }
            if (event.token_usage) {
              tokenUsage = toMongoTokenUsage(event.token_usage);
            }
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
        tokenUsage,
        thinkingLevelId: thinkingLevel.id,
        thinkingLevelLabelVi: thinkingLevel.labelVi,
        thinkingLevelLabelEn: thinkingLevel.labelEn,
        responseTimeMs: Date.now() - startedAt,
      });
      const savedMessage = await assistantMessage.save();
      await this.chatSessionService.addTokenUsage(sessionId, tokenUsage);

      res.write(
        formatSseEvent({
          type: 'message_saved',
          messageId: String(savedMessage._id),
          status,
          language,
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
      // upstream.destroy() thường khiến for-await ở trên ném lỗi thay vì kết
      // thúc êm — đây vẫn là "người dùng chủ động dừng", không phải sự cố.
      if (clientDisconnected) {
        await this.saveStoppedMessage(sessionId, fullAnswer);
        return;
      }

      this.logger.error(
        `AI stream failed for session ${sessionId}: ${error}`,
      );

      const aiUnavailableMessage = getAiUnavailableMessage();
      const fallbackMessage = new this.chatMessageModel({
        sessionId,
        role: MessageRole.ASSISTANT,
        content: aiUnavailableMessage,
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

  // Lưu đúng phần chữ đã stream về tới lúc người dùng bấm Dừng, để tải lại
  // session vẫn thấy y nguyên câu trả lời dở dang — không có citations (AI
  // service chỉ gửi sau khi answer stream xong, chưa kịp tới) và không cộng
  // token usage (chưa có số liệu chính xác cho một lượt bị cắt ngang).
  private async saveStoppedMessage(
    sessionId: number,
    partialAnswer: string,
  ): Promise<void> {
    // Dừng trước khi kịp nhận chữ nào (vd bấm Dừng ngay khi vừa gửi) — không
    // có gì để lưu, tránh tạo bong bóng trả lời rỗng trong lịch sử.
    if (!partialAnswer.trim()) return;

    await new this.chatMessageModel({
      sessionId,
      role: MessageRole.ASSISTANT,
      content: partialAnswer,
    }).save();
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
    thinkingLevel: ThinkingLevel,
    geminiProvider: GeminiProvider,
    geminiModel: string,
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
      );
      const tokenUsage = toMongoTokenUsage(aiResult.token_usage);

      const assistantMessage = new this.chatMessageModel({
        sessionId,
        role: MessageRole.ASSISTANT,
        content: aiResult.answer,
        citations: aiResult.citations,
        language: aiResult.language,
        tokenUsage,
        thinkingLevelId: thinkingLevel.id,
        thinkingLevelLabelVi: thinkingLevel.labelVi,
        thinkingLevelLabelEn: thinkingLevel.labelEn,
        responseTimeMs: Date.now() - startedAt,
      });

      const savedMessage = await assistantMessage.save();
      await this.chatSessionService.addTokenUsage(sessionId, tokenUsage);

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
