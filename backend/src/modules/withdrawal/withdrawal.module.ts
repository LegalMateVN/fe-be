import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MailModule } from '../mail/mail.module';
import { NotificationModule } from '../notification/notification.module';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';
import { User } from '../user/entities/user.entity';
import { WalletModule } from '../wallet/wallet.module';
import { BankAccountController } from './bank-account.controller';
import { BankAccountService } from './bank-account.service';
import { BankAccount } from './entities/bank-account.entity';
import { WithdrawalCode } from './entities/withdrawal-code.entity';
import { WithdrawalRequest } from './entities/withdrawal-request.entity';
import { PayosPayoutGateway } from './gateways/payos-payout.gateway';
import { PAYOUT_GATEWAY } from './gateways/payout-gateway';
import { PayoutReconcileService } from './payout-reconcile.service';
import { WithdrawalAdminController } from './withdrawal-admin.controller';
import { WithdrawalController } from './withdrawal.controller';
import { WithdrawalCodeService } from './withdrawal-code.service';
import { WithdrawalService } from './withdrawal.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BankAccount,
      WithdrawalRequest,
      WithdrawalCode,
      User,
    ]),
    WalletModule,
    NotificationModule,
    PlatformSettingsModule,
    MailModule,
  ],
  controllers: [
    BankAccountController,
    WithdrawalController,
    WithdrawalAdminController,
  ],
  providers: [
    BankAccountService,
    WithdrawalService,
    WithdrawalCodeService,
    // Behind a token so a test can script the provider's answers, the same
    // way the top-up gateways are wired.
    { provide: PAYOUT_GATEWAY, useClass: PayosPayoutGateway },
    PayoutReconcileService,
  ],
})
export class WithdrawalModule {}
