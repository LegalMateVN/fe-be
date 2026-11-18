import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  ChatMessage,
  ChatMessageSchema,
} from '../chat-messages/schemas/chat-message.schema';
import { ChatSessionModule } from '../chat-session/chat-session.module';
import {
  AdminChatFeedbackController,
  ChatFeedbackController,
} from './chat-feedback.controller';
import { ChatFeedbackService } from './chat-feedback.service';
import { ChatMessageFeedback } from './entities/chat-message-feedback.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([ChatMessageFeedback]),
    MongooseModule.forFeature([
      { name: ChatMessage.name, schema: ChatMessageSchema },
    ]),
    ChatSessionModule,
  ],
  controllers: [ChatFeedbackController, AdminChatFeedbackController],
  providers: [ChatFeedbackService],
  exports: [ChatFeedbackService],
})
export class ChatFeedbackModule {}
