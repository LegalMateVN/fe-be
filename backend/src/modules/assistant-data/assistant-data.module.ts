import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConsultationModule } from '../consultation/consultation.module';
import { Consultation } from '../consultation/entities/consultation.entity';
import { Document } from '../document/entities/document.entity';
import { EarningsModule } from '../earnings/earnings.module';
import { FinanceModule } from '../finance/finance.module';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { LawyerVerificationRequest } from '../lawyer/entities/lawyer-verification-request.entity';
import { LawyerModule } from '../lawyer/lawyer.module';
import { PracticeArea } from '../practice-area/entities/practice-area.entity';
import { QuestionStatsModule } from '../question-stats/question-stats.module';
import { Report } from '../report/entities/report.entity';
import { Review } from '../review/entities/review.entity';
import { ReviewModule } from '../review/review.module';
import { User } from '../user/entities/user.entity';
import { WalletTransaction } from '../wallet/entities/wallet-transaction.entity';
import { Wallet } from '../wallet/entities/wallet.entity';
import { WalletModule } from '../wallet/wallet.module';
import { WithdrawalRequest } from '../withdrawal/entities/withdrawal-request.entity';
import { AdminAssistantDataController } from './admin-assistant-data.controller';
import { AdminAssistantDataService } from './admin-assistant-data.service';
import { AssistantDataTokenService } from './assistant-data-token.service';
import { AssistantDataGuard } from './assistant-data.guard';
import { LawyerAssistantDataController } from './lawyer-assistant-data.controller';
import { LawyerAssistantDataService } from './lawyer-assistant-data.service';

// The data the AI assistant reads for lawyers about their own work and for
// admins about the whole platform, behind a data token the backend signs
// per question (staff-ai-assistant.md). Read-only; it reads other modules'
// tables through their entities and services and changes nothing.
@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Consultation,
      LawyerProfile,
      Review,
      Report,
      WithdrawalRequest,
      LawyerVerificationRequest,
      WalletTransaction,
      Wallet,
      Document,
      PracticeArea,
    ]),
    // Signed with the backend's own secret, like the file-link tokens
    // (MinioModule); the audience keeps the two apart.
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
      }),
    }),
    EarningsModule,
    WalletModule,
    ReviewModule,
    LawyerModule,
    // The admin's figures come from the services of the screens they link
    // to, so the chat and the screen agree.
    FinanceModule,
    QuestionStatsModule,
    ConsultationModule,
  ],
  controllers: [LawyerAssistantDataController, AdminAssistantDataController],
  providers: [
    AssistantDataTokenService,
    AssistantDataGuard,
    LawyerAssistantDataService,
    AdminAssistantDataService,
  ],
  // ChatMessagesModule signs a token with each staff question.
  exports: [AssistantDataTokenService],
})
export class AssistantDataModule {}
