import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChatSession } from './entities/chat-session.entity';

@Injectable()
export class ChatSessionService {
  constructor(
    @InjectRepository(ChatSession)
    private readonly sessionRepository: Repository<ChatSession>,
  ) {}

  async createSession(
    userId: number,
    title: string = 'Cuộc trò chuyện mới',
  ): Promise<ChatSession> {
    const session = this.sessionRepository.create({
      title,
      user: { id: userId },
    });
    return this.sessionRepository.save(session);
  }

  async getUserSessions(userId: number): Promise<ChatSession[]> {
    return this.sessionRepository.find({
      where: { user: { id: userId } },
      order: { updatedAt: 'DESC' },
    });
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

    if (!session) throw new NotFoundException('Không tìm thấy phiên chat');
    if (session.user.id !== userId)
      throw new ForbiddenException(
        'Bạn không có quyền truy cập phiên chat này',
      );

    return session;
  }

  async touchSession(sessionId: number): Promise<void> {
    await this.sessionRepository.update(sessionId, { updatedAt: new Date() });
  }

  async setPinned(
    sessionId: number,
    userId: number,
    isPinned: boolean,
  ): Promise<ChatSession> {
    const session = await this.getSessionForUser(sessionId, userId);
    session.isPinned = isPinned;
    return this.sessionRepository.save(session);
  }
}
