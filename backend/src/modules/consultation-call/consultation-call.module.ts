import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Consultation } from '../consultation/entities/consultation.entity';
import { ConsultationEvent } from '../consultation/entities/consultation-event.entity';
import {
  ConsultationMessage,
  ConsultationMessageSchema,
} from '../consultation-messages/schemas/consultation-message.schema';
import { ConversationModule } from '../conversation/conversation.module';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { NotificationModule } from '../notification/notification.module';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';
import { PushModule } from '../push/push.module';
import { RealtimeHintModule } from '../realtime/realtime-hint.module';
import { User } from '../user/entities/user.entity';
import { CallMessageService } from './call-message.service';
import { ConsultationCallController } from './consultation-call.controller';
import { ConsultationCallSweeperService } from './consultation-call-sweeper.service';
import { ConsultationCallService } from './consultation-call.service';
import { ConsultationCallSession } from './entities/consultation-call-session.entity';

// Calls inside a consultation (phase2-data-model.md §4, "Gọi điện trong
// phiên").
//
// The consultation entities are read-only here: the call asks whether the
// consultation is in progress and writes its own rows and events, nothing
// more. RealtimeHintModule (not RealtimeModule) is what rings the other
// side, for the same reason the chat uses it — see the note there. A
// closed call is written into the chat thread straight through the
// messages collection (CallMessageService): ConsultationMessagesModule
// already depends on this module for the room's call, so it cannot be
// the one to write it.
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ConsultationMessage.name, schema: ConsultationMessageSchema },
    ]),
    ConversationModule,
    TypeOrmModule.forFeature([
      ConsultationCallSession,
      Consultation,
      ConsultationEvent,
      LawyerProfile,
      User,
    ]),
    NotificationModule,
    // roomGraceMinutes: calls close with the room (§4, "Kết thúc").
    PlatformSettingsModule,
    PushModule,
    RealtimeHintModule,
  ],
  controllers: [ConsultationCallController],
  providers: [
    CallMessageService,
    ConsultationCallService,
    ConsultationCallSweeperService,
  ],
  exports: [ConsultationCallService],
})
export class ConsultationCallModule {}
