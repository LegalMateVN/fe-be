import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Consultation } from '../consultation/entities/consultation.entity';
import { EarningsModule } from '../earnings/earnings.module';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { LawyerModule } from '../lawyer/lawyer.module';
import { Report } from '../report/entities/report.entity';
import { Review } from '../review/entities/review.entity';
import { ReviewModule } from '../review/review.module';
import { User } from '../user/entities/user.entity';
import { WalletModule } from '../wallet/wallet.module';
import { WithdrawalRequest } from '../withdrawal/entities/withdrawal-request.entity';
import { AssistantDataTokenService } from './assistant-data-token.service';
import { AssistantDataGuard } from './assistant-data.guard';
import { LawyerAssistantDataController } from './lawyer-assistant-data.controller';
import { LawyerAssistantDataService } from './lawyer-assistant-data.service';

// The data the AI assistant reads for lawyers (and later admins) about
// their own work, behind a data token the backend signs per question
// (staff-ai-assistant.md). Read-only; it reads other modules' tables
// through their entities and services and changes nothing.
@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Consultation,
      LawyerProfile,
      Review,
      Report,
      WithdrawalRequest,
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
  ],
  controllers: [LawyerAssistantDataController],
  providers: [
    AssistantDataTokenService,
    AssistantDataGuard,
    LawyerAssistantDataService,
  ],
  // ChatMessagesModule signs a token with each staff question.
  exports: [AssistantDataTokenService],
})
export class AssistantDataModule {}
