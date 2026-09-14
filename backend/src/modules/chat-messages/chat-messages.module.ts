import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerModule } from '@nestjs/throttler';
import { AiModule } from '../ai/ai.module';
import { ChatSessionModule } from '../chat-session/chat-session.module';
import { DocumentModule } from '../document/document.module';
import { GeminiProviderModule } from '../gemini-provider/gemini-provider.module';
import { MinioModule } from '../minio/minio.module';
import { ThinkingLevelModule } from '../thinking-level/thinking-level.module';
import { ChatAttachmentController } from './chat-attachment.controller';
import { ChatAttachmentPublicController } from './chat-attachment-public.controller';
import { ChatAttachmentService } from './chat-attachment.service';
import { ChatMessageExportPublicController } from './chat-message-export-public.controller';
import { ChatMessageExportService } from './chat-message-export.service';
import { ChatMessagesController } from './chat-messages.controller';
import { ChatMessagesService } from './chat-messages.service';
import { ChatMessage, ChatMessageSchema } from './schemas/chat-message.schema';

@Module({
  imports: [
    ChatSessionModule,
    AiModule,
    ThinkingLevelModule,
    GeminiProviderModule,
    MinioModule,
    // Chỉ để lấy DocumentConversionService (LibreOffice) — xem
    // ChatAttachmentService.getDisplayContent/ChatMessageExportService.
    DocumentModule,
    MongooseModule.forFeature([
      { name: ChatMessage.name, schema: ChatMessageSchema },
    ]),
    // Chỉ dùng cho ChatAttachmentController (rate limit upload) — đăng ký ở
    // đây (không phải AppModule) vì ThrottlerModule không tự @Global(), phải
    // import đúng module cần dùng ThrottlerGuard. getTracker theo user (không
    // theo IP) vì nhiều user có thể đứng sau cùng 1 NAT/proxy.
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 10,
        getTracker: (req: Record<string, unknown>) => {
          const user = req.user as { id?: number | string } | undefined;
          return user?.id !== undefined ? `user-${user.id}` : String(req.ip);
        },
      },
    ]),
  ],
  controllers: [
    ChatMessagesController,
    ChatAttachmentController,
    ChatAttachmentPublicController,
    ChatMessageExportPublicController,
  ],
  providers: [
    ChatMessagesService,
    ChatAttachmentService,
    ChatMessageExportService,
  ],
})
export class ChatMessagesModule {}
