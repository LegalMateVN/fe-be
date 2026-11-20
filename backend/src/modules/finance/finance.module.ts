import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Consultation } from '../consultation/entities/consultation.entity';
import { WalletTransaction } from '../wallet/entities/wallet-transaction.entity';
import { Wallet } from '../wallet/entities/wallet.entity';
import { WithdrawalRequest } from '../withdrawal/entities/withdrawal-request.entity';
import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';

// Read-only views over the wallet ledger for the admin finance screen,
// plus the consultations whose money it is still holding. Reads
// Consultations through the entity, not ConsultationModule.
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Wallet,
      WalletTransaction,
      WithdrawalRequest,
      Consultation,
    ]),
  ],
  controllers: [FinanceController],
  providers: [FinanceService],
  // The admin AI assistant reads the same summary (AssistantDataModule).
  exports: [FinanceService],
})
export class FinanceModule {}
