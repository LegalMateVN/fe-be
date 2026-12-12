import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { User } from '../user/entities/user.entity';
import { WalletTransaction } from './entities/wallet-transaction.entity';
import { Wallet } from './entities/wallet.entity';
import {
  WalletAdminController,
  WalletOwnerAdminController,
} from './wallet-admin.controller';
import { WalletController } from './wallet.controller';
import { WalletService } from './wallet.service';

// Exports WalletService for the consultation flow (holdForConsultation,
// refundConsultation, releaseConsultation, settleEarning).
@Module({
  imports: [
    TypeOrmModule.forFeature([Wallet, WalletTransaction, User]),
    AuditLogModule,
  ],
  controllers: [
    WalletController,
    WalletAdminController,
    WalletOwnerAdminController,
  ],
  providers: [WalletService],
  exports: [WalletService],
})
export class WalletModule {}
