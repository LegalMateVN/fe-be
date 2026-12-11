import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { PromotionModule } from '../promotion/promotion.module';
import { ConsultationEvent } from '../consultation/entities/consultation-event.entity';
import { Consultation } from '../consultation/entities/consultation.entity';
import { KeycloakModule } from '../keycloak/keycloak.module';
import { MailModule } from '../mail/mail.module';
import { MinioModule } from '../minio/minio.module';
import { NotificationModule } from '../notification/notification.module';
import { UserSessionModule } from '../user-session/user-session.module';
import { WalletTransaction } from '../wallet/entities/wallet-transaction.entity';
import { Wallet } from '../wallet/entities/wallet.entity';
import { WalletModule } from '../wallet/wallet.module';
import { WithdrawalRequest } from '../withdrawal/entities/withdrawal-request.entity';
import { AccountDeletionCodeService } from './account-deletion-code.service';
import { AccountDeletionCancellations } from './account-deletion.cancellations.service';
import { AccountDeletionGuard } from './account-deletion.guard.service';
import { AvatarPublicController } from './avatar-public.controller';
import { AccountDeletionCode } from './entities/account-deletion-code.entity';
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
      AccountDeletionCode,
    ]),
    MinioModule,
    KeycloakModule,
    WalletModule,
    NotificationModule,
    MailModule,
    UserSessionModule,
    AuditLogModule,
    // A forced deletion's refunds give vouchers back (V3).
    PromotionModule,
  ],
  controllers: [UserController, AvatarPublicController],
  providers: [
    UserService,
    AccountDeletionGuard,
    AccountDeletionCancellations,
    AccountDeletionCodeService,
  ],
  exports: [UserService, AccountDeletionGuard],
})
export class UserModule {}
