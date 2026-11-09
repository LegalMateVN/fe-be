import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConsultationEvent } from '../consultation/entities/consultation-event.entity';
import { Consultation } from '../consultation/entities/consultation.entity';
import { KeycloakModule } from '../keycloak/keycloak.module';
import { MinioModule } from '../minio/minio.module';
import { NotificationModule } from '../notification/notification.module';
import { WalletTransaction } from '../wallet/entities/wallet-transaction.entity';
import { Wallet } from '../wallet/entities/wallet.entity';
import { WalletModule } from '../wallet/wallet.module';
import { WithdrawalRequest } from '../withdrawal/entities/withdrawal-request.entity';
import { AccountDeletionCancellations } from './account-deletion.cancellations.service';
import { AccountDeletionGuard } from './account-deletion.guard.service';
import { AvatarPublicController } from './avatar-public.controller';
import { User } from './entities/user.entity';
import { UserController } from './user.controller';
import { UserService } from './user.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Wallet,
      WalletTransaction,
      WithdrawalRequest,
      Consultation,
      ConsultationEvent,
    ]),
    MinioModule,
    KeycloakModule,
    WalletModule,
    NotificationModule,
  ],
  controllers: [UserController, AvatarPublicController],
  providers: [UserService, AccountDeletionGuard, AccountDeletionCancellations],
  exports: [UserService, AccountDeletionGuard],
})
export class UserModule {}
