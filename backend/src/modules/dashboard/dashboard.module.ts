import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  ChatMessage,
  ChatMessageSchema,
} from '../chat-messages/schemas/chat-message.schema';
import { ChatSession } from '../chat-session/entities/chat-session.entity';
import { Document } from '../document/entities/document.entity';
import { ThinkingLevel } from '../thinking-level/entities/thinking-level.entity';
import { User } from '../user/entities/user.entity';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Document, ChatSession, ThinkingLevel]),
    MongooseModule.forFeature([
      { name: ChatMessage.name, schema: ChatMessageSchema },
    ]),
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
