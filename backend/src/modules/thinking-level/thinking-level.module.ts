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
    // Chỉ để đọc thống kê "mức nào được dùng nhiều nhất" (xem
    // ThinkingLevelService.getMostUsedThinkingLevelId) — không tạo phụ thuộc
    // vào ChatMessagesModule, chỉ đăng ký cùng 1 schema Mongo ở module khác.
    MongooseModule.forFeature([
      { name: ChatMessage.name, schema: ChatMessageSchema },
    ]),
  ],
  controllers: [ThinkingLevelController, ThinkingLevelAdminController],
  providers: [ThinkingLevelService],
  exports: [ThinkingLevelService],
})
export class ThinkingLevelModule {}
