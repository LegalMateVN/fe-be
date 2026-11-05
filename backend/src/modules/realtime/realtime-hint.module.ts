import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../user/entities/user.entity';
import { AgoraService } from './agora/agora.service';
import { HintSignerService } from './agora/hint-signer.service';
import { SignalingRestClient } from './agora/signaling-rest.client';
import { RealtimeDevice } from './entities/realtime-device.entity';
import { HintPublisherService } from './hint-publisher.service';
import { RealtimeDeviceService } from './realtime-device.service';

// Everything needed to SEND a hint, and nothing else
// (phase2-data-model.md §4, realtime).
//
// Split out of RealtimeModule because that one also carries the routes a
// tab calls, which need LawyerModule for the lawyer's presence — and
// LawyerModule reaches back into ConsultationModule. A module that wants
// to ring somebody (an instant request, a new message) imports this one
// and stays out of that circle.
@Module({
  imports: [TypeOrmModule.forFeature([RealtimeDevice, User])],
  providers: [
    AgoraService,
    HintSignerService,
    SignalingRestClient,
    RealtimeDeviceService,
    HintPublisherService,
  ],
  // HintSignerService is exported for RealtimeController, which hands the
  // verification key to a client over HTTPS.
  exports: [
    RealtimeDeviceService,
    HintPublisherService,
    AgoraService,
    HintSignerService,
  ],
})
export class RealtimeHintModule {}
