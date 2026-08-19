import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectRepository } from '@nestjs/typeorm';
import { Model } from 'mongoose';
import { Repository } from 'typeorm';
import { ChatMessage } from '../chat-messages/schemas/chat-message.schema';
import { ChatSession } from './entities/chat-session.entity';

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

  async updateSession(
    sessionId: number,
    userId: number,
    updates: { title?: string; isPinned?: boolean },
  ): Promise<ChatSession> {
    const session = await this.getSessionForUser(sessionId, userId);

    if (updates.title !== undefined) session.title = updates.title;
    if (updates.isPinned !== undefined) session.isPinned = updates.isPinned;

    return this.sessionRepository.save(session);
  }

  async deleteSession(sessionId: number, userId: number): Promise<void> {
    await this.getSessionForUser(sessionId, userId);

    await this.chatMessageModel.deleteMany({ sessionId });
    await this.sessionRepository.delete(sessionId);
  }
}
