import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  ChatMessage,
  ChatMessageSchema,
} from '../chat-messages/schemas/chat-message.schema';
import { ChatSession } from '../chat-session/entities/chat-session.entity';
import { PracticeArea } from '../practice-area/entities/practice-area.entity';
import { QuestionStatsController } from './question-stats.controller';
import { QuestionStatsService } from './question-stats.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([PracticeArea, ChatSession]),
    MongooseModule.forFeature([
      { name: ChatMessage.name, schema: ChatMessageSchema },
    ]),
  ],
  controllers: [QuestionStatsController],
  providers: [QuestionStatsService],
  // The admin AI assistant reads the same statistics (AssistantDataModule).
  exports: [QuestionStatsService],
})
export class QuestionStatsModule {}
