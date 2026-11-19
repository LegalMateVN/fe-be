import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Consultation } from '../consultation/entities/consultation.entity';
import { WalletTransaction } from '../wallet/entities/wallet-transaction.entity';
import { WalletModule } from '../wallet/wallet.module';
import { EarningsController } from './earnings.controller';
import { EarningsService } from './earnings.service';

// Read-only views of a lawyer's own earnings for the portal. Reads
// Consultations through the entity rather than ConsultationModule, which
// owns the write side and has no need to know about this.
@Module({
  imports: [
    TypeOrmModule.forFeature([Consultation, WalletTransaction]),
    WalletModule,
  ],
  controllers: [EarningsController],
  providers: [EarningsService],
  // The AI assistant's lawyer data (AssistantDataModule).
  exports: [EarningsService],
})
export class EarningsModule {}
