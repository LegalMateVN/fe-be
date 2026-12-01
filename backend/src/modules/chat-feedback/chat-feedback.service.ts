import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectRepository } from '@nestjs/typeorm';
import { isValidObjectId, Model, Types } from 'mongoose';
import { In, Repository } from 'typeorm';
import { PageMetaDto, paginate } from 'src/common/pagination';
import { t } from '../../i18n/messages';
import { ChatMessage } from '../chat-messages/schemas/chat-message.schema';
import { ChatSessionService } from '../chat-session/chat-session.service';
import {
  AdminFeedbackItemDto,
  AdminFeedbackQueryDto,
} from './dto/admin-feedback-query.dto';
import { MyFeedbackDto, SetFeedbackDto } from './dto/set-feedback.dto';
import {
  ChatMessageFeedback,
  FeedbackRating,
} from './entities/chat-message-feedback.entity';

const toMyFeedback = (row: ChatMessageFeedback): MyFeedbackDto => ({
  rating: row.rating,
  reasonCode: row.reasonCode,
  reason: row.reason,
});

// 👍/👎 on the AI's answers: the owner of the chat rates an assistant
// message, the admin reads the ratings (mostly the 👎 ones) as the list of
// bad answers to turn into eval cases (ai/evals, see
// ai/scripts/export_feedback_cases.py).
@Injectable()
export class ChatFeedbackService {
  constructor(
    @InjectRepository(ChatMessageFeedback)
    private readonly feedback: Repository<ChatMessageFeedback>,
    @InjectModel(ChatMessage.name)
    private readonly messages: Model<ChatMessage>,
    private readonly chatSessionService: ChatSessionService,
  ) {}

  // Rates (or re-rates) an answer; rating=null clears it. Returns the
  // rating now stored, null when cleared.
  async setFeedback(
    userId: number,
    messageId: string,
    dto: SetFeedbackDto,
  ): Promise<MyFeedbackDto | null> {
    if (!isValidObjectId(messageId)) {
      throw new NotFoundException(t('chat.messageNotFound'));
    }
    const message = await this.messages
      .findById(messageId, { sessionId: 1, role: 1, requestId: 1 })
      .lean<Pick<ChatMessage, 'sessionId' | 'role' | 'requestId'>>();
    if (!message) throw new NotFoundException(t('chat.messageNotFound'));
    // Throws 404/403 when the session isn't this user's.
    await this.chatSessionService.getSessionForUser(message.sessionId, userId);
    if (message.role !== 'assistant') {
      throw new BadRequestException(t('chat.feedbackOnlyAssistant'));
    }

    if (dto.rating === null || dto.rating === undefined) {
      await this.feedback.delete({ messageId, userId });
      return null;
    }

    const isDown = dto.rating === FeedbackRating.DOWN;
    const existing = await this.feedback.findOne({
      where: { messageId, userId },
    });
    const row = existing ?? this.feedback.create({ messageId, userId });
    row.sessionId = message.sessionId;
    row.rating = dto.rating;
    // A reason only explains a 👎; switching to 👍 drops it.
    row.reasonCode = isDown ? (dto.reasonCode ?? null) : null;
    row.reason = isDown ? dto.reason || null : null;
    row.requestId = message.requestId ?? null;
    return toMyFeedback(await this.feedback.save(row));
  }

  // The current user's ratings of the given messages, by messageId — for
  // GET .../messages to show which button is already pressed.
  async getMyFeedback(
    userId: number,
    messageIds: string[],
  ): Promise<Map<string, MyFeedbackDto>> {
    if (messageIds.length === 0) return new Map();
    const rows = await this.feedback.find({
      where: { userId, messageId: In(messageIds) },
    });
    return new Map(rows.map((row) => [row.messageId, toMyFeedback(row)]));
  }

  async listForAdmin(query: AdminFeedbackQueryDto): Promise<{
    items: AdminFeedbackItemDto[];
    meta: PageMetaDto;
    counts: { up: number; down: number };
  }> {
    const qb = this.feedback
      .createQueryBuilder('feedback')
      .leftJoinAndSelect('feedback.user', 'user')
      .orderBy('feedback.updatedAt', 'DESC')
      .addOrderBy('feedback.id', 'DESC');
    if (query.rating) {
      qb.where('feedback.rating = :rating', { rating: query.rating });
    }
    const [{ items, meta }, up, down] = await Promise.all([
      paginate(qb, query),
      this.feedback.count({ where: { rating: FeedbackRating.UP } }),
      this.feedback.count({ where: { rating: FeedbackRating.DOWN } }),
    ]);

    const answers = await this.messages
      .find(
        { _id: { $in: items.map((item) => item.messageId) } },
        { sessionId: 1, content: 1, status: 1, createdAt: 1 },
      )
      .lean<
        (Pick<ChatMessage, 'sessionId' | 'content' | 'status'> & {
          _id: Types.ObjectId;
          createdAt: Date;
        })[]
      >();
    const answerById = new Map(answers.map((a) => [String(a._id), a]));

    // A question and its answer are separate documents: the question is
    // the newest user message before the answer in the same session.
    const questions = await Promise.all(
      items.map(async (item) => {
        const answer = answerById.get(item.messageId);
        if (!answer) return null;
        return this.messages
          .findOne(
            {
              sessionId: answer.sessionId,
              role: 'user',
              _id: { $lt: answer._id },
            },
            { content: 1 },
          )
          .sort({ _id: -1 })
          .lean<Pick<ChatMessage, 'content'>>();
      }),
    );

    return {
      items: items.map((item, index) => {
        const answer = answerById.get(item.messageId);
        return {
          id: item.id,
          rating: item.rating,
          reasonCode: item.reasonCode,
          reason: item.reason,
          requestId: item.requestId,
          messageId: item.messageId,
          sessionId: item.sessionId,
          user: item.user
            ? {
                id: item.user.id,
                name: item.user.name,
                email: item.user.email,
              }
            : null,
          question: questions[index]?.content ?? null,
          answer: answer?.content ?? null,
          answerStatus: answer?.status ?? null,
          answeredAt: answer?.createdAt ?? null,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        };
      }),
      meta,
      counts: { up, down },
    };
  }
}
