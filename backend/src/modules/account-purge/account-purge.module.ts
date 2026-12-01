import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  ChatMessage,
  ChatMessageSchema,
} from '../chat-messages/schemas/chat-message.schema';
import { ChatSession } from '../chat-session/entities/chat-session.entity';
import { LawyerDocument } from '../lawyer/entities/lawyer-document.entity';
import { KeycloakModule } from '../keycloak/keycloak.module';
import { MinioModule } from '../minio/minio.module';
import { User } from '../user/entities/user.entity';
import { AccountPurgeService } from './account-purge.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, ChatSession, LawyerDocument]),
    MongooseModule.forFeature([
      { name: ChatMessage.name, schema: ChatMessageSchema },
    ]),
    MinioModule,
    KeycloakModule,
  ],
  providers: [AccountPurgeService],
})
export class AccountPurgeModule {}
