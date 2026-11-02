import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConsultationCallModule } from '../consultation-call/consultation-call.module';
import { Consultation } from '../consultation/entities/consultation.entity';
import { ConsultationEvent } from '../consultation/entities/consultation-event.entity';
import { ConversationModule } from '../conversation/conversation.module';
import { MinioModule } from '../minio/minio.module';
import { NotificationModule } from '../notification/notification.module';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { User } from '../user/entities/user.entity';
import { ConsultationAttachmentPublicController } from './consultation-attachment-public.controller';
import { ConsultationAttachmentService } from './consultation-attachment.service';
import { ConsultationMessagesController } from './consultation-messages.controller';
import { ConsultationMessagesService } from './consultation-messages.service';
import { MessageNotifyService } from './message-notify.service';
import { MessageRetentionService } from './message-retention.service';
import { RealtimeSyncController } from './realtime-sync.controller';
import {
  ConsultationMessage,
  ConsultationMessageSchema,
} from './schemas/consultation-message.schema';

// Chat between a client and a lawyer: the messages (MongoDB), the routes
// both sides use, and the worker that sends their hints.
//
// The consultation entities are read-only here — the chat only asks
// whether a consultation is in progress and writes its join events.
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ConsultationMessage.name, schema: ConsultationMessageSchema },
    ]),
    TypeOrmModule.forFeature([Consultation, ConsultationEvent, User]),
    ConversationModule,
    // The call shown in the room's header (§4, "Gọi điện trong phiên").
    ConsultationCallModule,
    // Files sent in the room (§3.2).
    MinioModule,
    NotificationModule,
    // joinEarlyMinutes: how long before the start the room opens (§1).
    PlatformSettingsModule,
    RealtimeModule,
  ],
  controllers: [
    ConsultationMessagesController,
    ConsultationAttachmentPublicController,
    RealtimeSyncController,
  ],
  providers: [
    ConsultationAttachmentService,
    ConsultationMessagesService,
    MessageNotifyService,
    MessageRetentionService,
  ],
  exports: [ConsultationMessagesService],
})
export class ConsultationMessagesModule {}
