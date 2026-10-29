import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LawyerModule } from '../lawyer/lawyer.module';
import { User } from '../user/entities/user.entity';
import { AgoraService } from './agora/agora.service';
import { HintSignerService } from './agora/hint-signer.service';
import { SignalingRestClient } from './agora/signaling-rest.client';
import { RealtimeDevice } from './entities/realtime-device.entity';
import { HintPublisherService } from './hint-publisher.service';
import { RealtimeController } from './realtime.controller';
import { RealtimeDeviceService } from './realtime-device.service';

// Agora Signaling: tokens, open tabs and the signed hints that tell a
// client to come and sync (phase2-data-model.md §4, realtime).
//
// Knows nothing about messages — whoever has something to announce
// enqueues it and ConsultationMessagesModule's worker calls
// HintPublisherService.
@Module({
  imports: [TypeOrmModule.forFeature([RealtimeDevice, User]), LawyerModule],
  controllers: [RealtimeController],
  providers: [
    AgoraService,
    HintSignerService,
    SignalingRestClient,
    RealtimeDeviceService,
    HintPublisherService,
  ],
  exports: [RealtimeDeviceService, HintPublisherService, AgoraService],
})
export class RealtimeModule {}
