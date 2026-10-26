import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WalletTransaction } from '../wallet/entities/wallet-transaction.entity';
import { Wallet } from '../wallet/entities/wallet.entity';
import { WithdrawalRequest } from '../withdrawal/entities/withdrawal-request.entity';
import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';

// Read-only views over the wallet ledger for the admin finance screen.
@Module({
  imports: [
    TypeOrmModule.forFeature([Wallet, WalletTransaction, WithdrawalRequest]),
  ],
  controllers: [FinanceController],
  providers: [FinanceService],
})
export class FinanceModule {}
