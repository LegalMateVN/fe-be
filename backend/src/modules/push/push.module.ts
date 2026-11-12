import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PushToken } from './entities/push-token.entity';
import { PushController } from './push.controller';
import { PushDispatcherService } from './push-dispatcher.service';
import { PushSenderService } from './push-sender.service';
import { PushTokenService } from './push.service';

// Push to the mobile app over FCM (phase2-data-model.md §4, "Push"):
// phones register here, bell notifications go out through the outbox
// dispatcher, and the call module rings through the sender directly.
@Module({
  imports: [TypeOrmModule.forFeature([PushToken])],
  controllers: [PushController],
  providers: [PushTokenService, PushSenderService, PushDispatcherService],
  exports: [PushSenderService, PushDispatcherService],
})
export class PushModule {}
