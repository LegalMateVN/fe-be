import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { ConversationService } from './conversation.service';
import { Conversation } from './entities/conversation.entity';

// The (client, lawyer) message threads. No controller of its own: the
// chat routes live in ConsultationMessagesModule, and the booking flow
// uses this service to give a new consultation its thread.
@Module({
  imports: [TypeOrmModule.forFeature([Conversation, LawyerProfile])],
  providers: [ConversationService],
  exports: [ConversationService],
})
export class ConversationModule {}
