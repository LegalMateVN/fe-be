import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { InjectModel } from '@nestjs/mongoose';
import { InjectRepository } from '@nestjs/typeorm';
import { Model } from 'mongoose';
import { Repository } from 'typeorm';
import { t } from '../../i18n/messages';
import {
  ChatMessage,
  TokenUsage,
} from '../chat-messages/schemas/chat-message.schema';
import { ChatSession } from './entities/chat-session.entity';

// Khớp MESSAGES_PAGE_SIZE bên chat-messages.service.ts — cùng cỡ trang cho
// cả 2 kiểu lazy-load (message + session list).
const SESSIONS_PAGE_SIZE = 30;

export interface GetUserSessionsResult {
  // Luôn trả ĐỦ, không phân trang — số lượng ghim luôn ít, và sidebar cũng
  // tách riêng khu "GHIM" hiện trọn vẹn bất kể đang cuộn tới đâu ở khu
  // "GẦN ĐÂY".
  pinned: ChatSession[];
  recent: ChatSession[];
  // null = đã lấy tới session KHÔNG GHIM cũ nhất, không còn gì để tải thêm.
  nextCursor: string | null;
}

// Cursor keyset 2 cột "updatedAt|id" (không dùng offset/skip — chậm dần khi
// danh sách dài, giống lý do getSessionMessages dùng cursor theo _id thay
// vì skip). Chỉ dùng updatedAt đơn lẻ không đủ: reorderSession() gán
// updatedAt nội suy giữa 2 session lân cận nên có thể trùng giá trị giữa
// nhiều session — thêm id làm tie-breaker để thứ tự luôn ổn định.
function encodeSessionsCursor(session: ChatSession): string {
  return `${session.updatedAt.toISOString()}|${session.id}`;
}

function decodeSessionsCursor(cursor: string): { updatedAt: Date; id: number } {
  const [updatedAtStr, idStr] = cursor.split('|');
  return { updatedAt: new Date(updatedAtStr), id: Number(idStr) };
}

@Injectable()
export class ChatSessionService {
  constructor(
    @InjectRepository(ChatSession)
    private readonly sessionRepository: Repository<ChatSession>,
    @InjectModel(ChatMessage.name)
    private readonly chatMessageModel: Model<ChatMessage>,
  ) {}

  async createSession(
    userId: number,
    title: string = 'Cuộc trò chuyện mới',
  ): Promise<ChatSession> {
    const session = this.sessionRepository.create({
      title,
      slug: randomUUID(),
      user: { id: userId },
    });
    return this.sessionRepository.save(session);
  }

  async getUserSessions(
    userId: number,
    cursor?: string,
    limit: number = SESSIONS_PAGE_SIZE,
  ): Promise<GetUserSessionsResult> {
    const pinned = await this.sessionRepository.find({
      where: { user: { id: userId }, isPinned: true },
      order: { updatedAt: 'DESC' },
    });

    const qb = this.sessionRepository
      .createQueryBuilder('session')
      .where('session.userId = :userId', { userId })
      .andWhere('session.isPinned = false');

    if (cursor) {
      const decoded = decodeSessionsCursor(cursor);
      qb.andWhere('(session.updatedAt, session.id) < (:cursorUpdatedAt, :cursorId)', {
        cursorUpdatedAt: decoded.updatedAt,
        cursorId: decoded.id,
      });
    }

    // Lấy dư 1 bản ghi để biết còn trang cũ hơn hay không, khỏi phải đếm
    // tổng số session riêng (giống getSessionMessages).
    const page = await qb
      .orderBy('session.updatedAt', 'DESC')
      .addOrderBy('session.id', 'DESC')
      .take(limit + 1)
      .getMany();

    const hasMore = page.length > limit;
    const recent = hasMore ? page.slice(0, limit) : page;

    return {
      pinned,
      recent,
      nextCursor: hasMore ? encodeSessionsCursor(recent[recent.length - 1]) : null,
    };
  }

  // Ownership check reused by ChatMessagesService before it touches Mongo.
  async getSessionForUser(
    sessionId: number,
    userId: number,
  ): Promise<ChatSession> {
    const session = await this.sessionRepository.findOne({
      where: { id: sessionId },
      relations: ['user'],
    });

    if (!session) throw new NotFoundException(t('chatSession.notFound'));
    if (session.user.id !== userId)
      throw new ForbiddenException(t('chatSession.forbidden'));

    return session;
  }

  // Tra cứu 1 lần khi FE mở thẳng URL /sessions/:slug (bookmark, reload,
  // link chia sẻ) và chưa có sẵn session đó trong danh sách sidebar đã tải —
  // trả về id thật để FE dùng cho mọi API còn lại như trước giờ.
  async getSessionBySlugForUser(
    slug: string,
    userId: number,
  ): Promise<ChatSession> {
    const session = await this.sessionRepository.findOne({
      where: { slug },
      relations: ['user'],
    });

    if (!session) throw new NotFoundException(t('chatSession.notFound'));
    if (session.user.id !== userId)
      throw new ForbiddenException(t('chatSession.forbidden'));

    return session;
  }

  async touchSession(sessionId: number): Promise<void> {
    await this.sessionRepository.update(sessionId, { updatedAt: new Date() });
  }

  // Cộng dồn token của 1 lượt hỏi-đáp (hoặc 1 lần AI tự đặt tên) vào tổng
  // của session — gọi nội bộ từ ChatMessagesService, ngay sau khi quyền sở
  // hữu đã được kiểm tra ở bước đầu request nên không check lại ở đây (giống
  // touchSession). Dùng raw expression để cộng atomic ngay trong SQL (tránh
  // race đọc-sửa-ghi nếu 2 request cùng session chạy song song), và giữ
  // nguyên updatedAt cũ như updateSession() — cập nhật token không phải hoạt
  // động chat thật nên không được tự bump updatedAt.
  async addTokenUsage(
    sessionId: number,
    usage: Pick<
      TokenUsage,
      'promptTokens' | 'answerTokens' | 'thinkingTokens' | 'totalTokens'
    >,
  ): Promise<void> {
    const session = await this.sessionRepository.findOneByOrFail({
      id: sessionId,
    });

    await this.sessionRepository
      .createQueryBuilder()
      .update(ChatSession)
      .set({
        totalPromptTokens: () => `"totalPromptTokens" + :promptTokens`,
        totalAnswerTokens: () => `"totalAnswerTokens" + :answerTokens`,
        totalThinkingTokens: () =>
          `"totalThinkingTokens" + :thinkingTokens`,
        totalTokens: () => `"totalTokens" + :totalTokens`,
        updatedAt: session.updatedAt,
      })
      .where('id = :id', {
        id: sessionId,
        promptTokens: usage.promptTokens,
        answerTokens: usage.answerTokens,
        thinkingTokens: usage.thinkingTokens,
        totalTokens: usage.totalTokens,
      })
      .execute();
  }

  // Ghim/đổi tên (kể cả AI tự đặt tên) là sửa metadata, không phải hoạt động
  // chat thật, nên không được đổi updatedAt (tránh làm session cũ nhảy lên
  // đầu danh sách "Gần đây" chỉ vì bị ghim/đổi tên). @UpdateDateColumn tự
  // bump updatedAt trên MỌI UPDATE (kể cả Repository.update(), không riêng
  // save()) trừ khi cột đó được gán tường minh trong payload — nên phải tự
  // đưa lại đúng giá trị cũ vào patch để "ghi đè" hành vi tự động đó.
  async updateSession(
    sessionId: number,
    userId: number,
    updates: { title?: string; isPinned?: boolean },
  ): Promise<ChatSession> {
    const session = await this.getSessionForUser(sessionId, userId);

    const patch: Partial<ChatSession> = { updatedAt: session.updatedAt };
    if (updates.title !== undefined) patch.title = updates.title;
    if (updates.isPinned !== undefined) patch.isPinned = updates.isPinned;

    await this.sessionRepository.update(sessionId, patch);

    return this.sessionRepository.findOneByOrFail({ id: sessionId });
  }

  async deleteSession(sessionId: number, userId: number): Promise<void> {
    await this.getSessionForUser(sessionId, userId);

    await this.chatMessageModel.deleteMany({ sessionId });
    await this.sessionRepository.delete(sessionId);
  }

  // Kéo-thả sắp xếp lại vị trí trong sidebar: tái dùng chính cột updatedAt
  // (thay vì thêm cột "vị trí thủ công" riêng) bằng cách gán cho session vừa
  // kéo một mốc thời gian nằm GIỮA 2 session lân cận mới — nhờ vậy nó tự
  // "rơi đúng chỗ" khi danh sách vẫn sort theo updatedAt DESC như cũ, và vẫn
  // tự nhảy lên đầu bình thường nếu sau đó người dùng thật sự chat tiếp
  // trong session này (touchSession ghi đè bằng thời điểm hiện tại).
  async reorderSession(
    sessionId: number,
    userId: number,
    prevSessionId: number | null,
    nextSessionId: number | null,
  ): Promise<ChatSession> {
    await this.getSessionForUser(sessionId, userId);

    const [prevSession, nextSession] = await Promise.all([
      prevSessionId ? this.getSessionForUser(prevSessionId, userId) : null,
      nextSessionId ? this.getSessionForUser(nextSessionId, userId) : null,
    ]);

    let newUpdatedAt: Date;

    if (prevSession && nextSession) {
      newUpdatedAt = new Date(
        (prevSession.updatedAt.getTime() + nextSession.updatedAt.getTime()) /
          2,
      );
    } else if (nextSession) {
      // Thả lên đầu danh sách — cho nó mới hơn mọi thứ hiện có.
      newUpdatedAt = new Date();
    } else if (prevSession) {
      // Thả xuống cuối danh sách — cho nó cũ hơn session ngay phía trên.
      newUpdatedAt = new Date(prevSession.updatedAt.getTime() - 1000);
    } else {
      newUpdatedAt = new Date();
    }

    await this.sessionRepository.update(sessionId, {
      updatedAt: newUpdatedAt,
    });

    return this.sessionRepository.findOneByOrFail({ id: sessionId });
  }
}
