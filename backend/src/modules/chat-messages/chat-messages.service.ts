import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AiService, AskChatTurn } from '../ai/ai.service';
import { ChatSessionService } from '../chat-session/chat-session.service';
import { ChatMessage } from './schemas/chat-message.schema';
import { CreateMessageDto, MessageRole } from './dto/create-message.dto';

const HISTORY_LIMIT = 10;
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

  async getSessionMessages(sessionId: number, userId: number) {
    await this.chatSessionService.getSessionForUser(sessionId, userId);

    return this.chatMessageModel
      .find({ sessionId })
      .sort({ createdAt: 1 })
      .exec();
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

      const assistantMessage = new this.chatMessageModel({
        sessionId,
        role: MessageRole.ASSISTANT,
        content: aiResult.answer,
        citations: aiResult.citations,
      });

      const savedMessage = await assistantMessage.save();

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
      const title = await this.aiService.generateTitle(question, answer);

      if (title?.trim()) {
        await this.chatSessionService.updateSession(sessionId, userId, {
          title: title.trim(),
        });
      }
    } catch (error) {
      this.logger.error(
        `Session title generation failed for session ${sessionId}: ${error}`,
      );
    }
  }
}
