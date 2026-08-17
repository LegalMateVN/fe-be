import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ChatSessionService } from '../chat-session/chat-session.service';
import { ChatMessage } from './schemas/chat-message.schema';
import { CreateMessageDto } from './dto/create-message.dto';

@Injectable()
export class ChatMessagesService {
  constructor(
    private readonly chatSessionService: ChatSessionService,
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

    const newMessage = new this.chatMessageModel({
      sessionId,
      role: createMessageDto.role,
      content: createMessageDto.content,
    });

    const savedMessage = await newMessage.save();

    await this.chatSessionService.touchSession(sessionId);

    return savedMessage;
  }
}
