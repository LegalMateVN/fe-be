import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerModule } from '@nestjs/throttler';
import { AiModule } from '../ai/ai.module';
import { AssistantDataModule } from '../assistant-data/assistant-data.module';
import { ChatFeedbackModule } from '../chat-feedback/chat-feedback.module';
import { ChatSessionModule } from '../chat-session/chat-session.module';
import { DocumentModule } from '../document/document.module';
import { GeminiProviderModule } from '../gemini-provider/gemini-provider.module';
import { MinioModule } from '../minio/minio.module';
import { PracticeAreaModule } from '../practice-area/practice-area.module';
import { ThinkingLevelModule } from '../thinking-level/thinking-level.module';
import { UserModule } from '../user/user.module';
import { ChatAttachmentController } from './chat-attachment.controller';
import { ChatAttachmentPublicController } from './chat-attachment-public.controller';
import { ChatAttachmentService } from './chat-attachment.service';
import { ChatHistoryMemoryService } from './chat-history-memory.service';
import { ChatMessageExportPublicController } from './chat-message-export-public.controller';
import { ChatMessageExportService } from './chat-message-export.service';
import { ChatMessagesController } from './chat-messages.controller';
import { ChatMessagesService } from './chat-messages.service';
import { ChatMessage, ChatMessageSchema } from './schemas/chat-message.schema';

@Module({
  imports: [
    ChatSessionModule,
    // Only for AssistantDataTokenService — the data token a lawyer's
    // question carries (see ChatMessagesService.askerContext).
    AssistantDataModule,
    // ChatFeedbackService.getMyFeedback — each loaded answer carries the
    // user's own 👍/👎.
    ChatFeedbackModule,
    AiModule,
    ThinkingLevelModule,
    GeminiProviderModule,
    MinioModule,
    // Only for PracticeAreaService.findActive — the list the AI tags each
    // question with, see ChatMessagesService.getAskPracticeAreas.
    PracticeAreaModule,
    // Only for UserService.ensureWithinTokenQuota/recordTokenUsage (see
    // ChatMessagesService) — the per-user anti-abuse token quota check.
    UserModule,
    // Only to get DocumentConversionService (LibreOffice) — see
    // ChatAttachmentService.getDisplayContent/ChatMessageExportService.
    DocumentModule,
    MongooseModule.forFeature([
      { name: ChatMessage.name, schema: ChatMessageSchema },
    ]),
    // Only used by ChatAttachmentController (upload rate limiting) —
    // registered here (not AppModule) since ThrottlerModule isn't
    // @Global() on its own, it must be imported into whichever module
    // needs ThrottlerGuard. getTracker keys by user (not IP) since
    // multiple users can sit behind the same NAT/proxy.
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
    ChatHistoryMemoryService,
    ChatAttachmentService,
    ChatMessageExportService,
  ],
})
export class ChatMessagesModule {}
