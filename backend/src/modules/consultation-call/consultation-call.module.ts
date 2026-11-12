import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Consultation } from '../consultation/entities/consultation.entity';
import { ConsultationEvent } from '../consultation/entities/consultation-event.entity';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { NotificationModule } from '../notification/notification.module';
import { PushModule } from '../push/push.module';
import { RealtimeHintModule } from '../realtime/realtime-hint.module';
import { User } from '../user/entities/user.entity';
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
// side, for the same reason the chat uses it — see the note there.
@Module({
  imports: [
    TypeOrmModule.forFeature([
      ConsultationCallSession,
      Consultation,
      ConsultationEvent,
      LawyerProfile,
      User,
    ]),
    NotificationModule,
    PushModule,
    RealtimeHintModule,
  ],
  controllers: [ConsultationCallController],
  providers: [ConsultationCallService, ConsultationCallSweeperService],
  exports: [ConsultationCallService],
})
export class ConsultationCallModule {}
