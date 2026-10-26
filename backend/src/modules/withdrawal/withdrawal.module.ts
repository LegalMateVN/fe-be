import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationModule } from '../notification/notification.module';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';
import { WalletModule } from '../wallet/wallet.module';
import { BankAccountController } from './bank-account.controller';
import { BankAccountService } from './bank-account.service';
import { BankAccount } from './entities/bank-account.entity';
import { WithdrawalRequest } from './entities/withdrawal-request.entity';
import { WithdrawalAdminController } from './withdrawal-admin.controller';
import { WithdrawalController } from './withdrawal.controller';
import { WithdrawalService } from './withdrawal.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([BankAccount, WithdrawalRequest]),
    WalletModule,
    NotificationModule,
    PlatformSettingsModule,
  ],
  controllers: [
    BankAccountController,
    WithdrawalController,
    WithdrawalAdminController,
  ],
  providers: [BankAccountService, WithdrawalService],
})
export class WithdrawalModule {}
