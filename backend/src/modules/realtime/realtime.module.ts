import { Module } from '@nestjs/common';
import { LawyerModule } from '../lawyer/lawyer.module';
import { RealtimeController } from './realtime.controller';
import { RealtimeHintModule } from './realtime-hint.module';

// Agora Signaling: tokens, open tabs and the signed hints that tell a
// client to come and sync (phase2-data-model.md §4, realtime).
//
// Knows nothing about messages — whoever has something to announce
// enqueues it and ConsultationMessagesModule's worker calls
// HintPublisherService.
//
// The sending half lives in RealtimeHintModule and is re-exported here, so
// a module that only rings somebody can import that one instead and avoid
// LawyerModule (see the note there).
@Module({
  imports: [RealtimeHintModule, LawyerModule],
  controllers: [RealtimeController],
  exports: [RealtimeHintModule],
})
export class RealtimeModule {}
