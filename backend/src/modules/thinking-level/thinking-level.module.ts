import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  ChatMessage,
  ChatMessageSchema,
} from '../chat-messages/schemas/chat-message.schema';
import { ThinkingLevel } from './entities/thinking-level.entity';
import { ThinkingLevelAdminController } from './thinking-level-admin.controller';
import { ThinkingLevelController } from './thinking-level.controller';
import { ThinkingLevelService } from './thinking-level.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ThinkingLevel]),
    // Only to read the "which level is used the most" statistic (see
    // ThinkingLevelService.getMostUsedThinkingLevelId) — doesn't create a
    // dependency on ChatMessagesModule, just registers the same Mongo
    // schema in another module.
    MongooseModule.forFeature([
      { name: ChatMessage.name, schema: ChatMessageSchema },
    ]),
  ],
  controllers: [ThinkingLevelController, ThinkingLevelAdminController],
  providers: [ThinkingLevelService],
  exports: [ThinkingLevelService],
})
export class ThinkingLevelModule {}
