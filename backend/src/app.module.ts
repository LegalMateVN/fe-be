import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AppThrottlerGuard, throttleLimit } from './guards/throttler.guard';
import { RequestOriginMiddleware } from './common/request-context';
import { LocaleMiddleware } from './i18n/locale.middleware';
import { AccountPurgeModule } from './modules/account-purge/account-purge.module';
import { AiModule } from './modules/ai/ai.module';
import { AssistantDataModule } from './modules/assistant-data/assistant-data.module';
import { AuthModule } from './modules/auth/auth.module';
import { ChatMessagesModule } from './modules/chat-messages/chat-messages.module';
import { ChatSessionModule } from './modules/chat-session/chat-session.module';
import { ConsultationModule } from './modules/consultation/consultation.module';
import { ConsultationMessagesModule } from './modules/consultation-messages/consultation-messages.module';
import { ConsultationCallModule } from './modules/consultation-call/consultation-call.module';
import { ConversationModule } from './modules/conversation/conversation.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { QuestionStatsModule } from './modules/question-stats/question-stats.module';
import { ChatFeedbackModule } from './modules/chat-feedback/chat-feedback.module';
import { DocumentModule } from './modules/document/document.module';
import { DocumentChunkModule } from './modules/document_chunk/document-chunk.module';
import { GeminiModelModule } from './modules/gemini-model/gemini-model.module';
import { GeminiProviderModule } from './modules/gemini-provider/gemini-provider.module';
import { HealthModule } from './modules/health/health.module';
import { LawyerModule } from './modules/lawyer/lawyer.module';
import { PushModule } from './modules/push/push.module';
import { NotificationModule } from './modules/notification/notification.module';
import { PlatformSettingsModule } from './modules/platform-settings/platform-settings.module';
import { LegalModule } from './modules/legal/legal.module';
import { PracticeAreaModule } from './modules/practice-area/practice-area.module';
import { ReportModule } from './modules/report/report.module';
import { InvoiceModule } from './modules/invoice/invoice.module';
import { RealtimeModule } from './modules/realtime/realtime.module';
import { ReviewModule } from './modules/review/review.module';
import { ThinkingLevelModule } from './modules/thinking-level/thinking-level.module';
import { EarningsModule } from './modules/earnings/earnings.module';
import { FinanceModule } from './modules/finance/finance.module';
import { TopupModule } from './modules/topup/topup.module';
import { WithdrawalModule } from './modules/withdrawal/withdrawal.module';
import { UserModule } from './modules/user/user.module';
import { WalletModule } from './modules/wallet/wallet.module';
import { PromotionModule } from './modules/promotion/promotion.module';
import { FeePromotionModule } from './modules/fee-promotion/fee-promotion.module';
import { AuditLogModule } from './modules/audit-log/audit-log.module';

@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [
        {
          name: 'default',
          ttl: 60000,
          limit: throttleLimit('THROTTLE_LIMIT', 100),
        },
      ],
    }),

    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.getOrThrow<string>('DB_HOST'),
        port: Number(configService.getOrThrow<string>('DB_PORT')),
        username: configService.getOrThrow<string>('DB_USERNAME'),
        password: configService.getOrThrow<string>('DB_PASSWORD'),
        database: configService.getOrThrow<string>('DB_NAME'),
        autoLoadEntities: true,
        // Migrations only — see src/database/migrations. Never enable
        // synchronize in shared/prod envs, it fights the migration history.
        // DB_SYNCHRONIZE is an opt-in local-dev escape hatch, off by default.
        synchronize: configService.get<string>('DB_SYNCHRONIZE') === 'true',
      }),
    }),

    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.get<string>('MONGODB_URI'),
      }),
    }),

    // Runs AccountPurgeService's daily @Cron.
    ScheduleModule.forRoot(),

    HealthModule,
    UserModule,
    AccountPurgeModule,
    AuthModule,
    ChatSessionModule,
    ChatMessagesModule,
    DocumentModule,
    DocumentChunkModule,
    AiModule,
    DashboardModule,
    QuestionStatsModule,
    ChatFeedbackModule,
    ThinkingLevelModule,
    GeminiProviderModule,
    GeminiModelModule,
    PracticeAreaModule,
    PlatformSettingsModule,
    LegalModule,
    NotificationModule,
    PushModule,
    LawyerModule,
    ConsultationModule,
    ReviewModule,
    ReportModule,
    WalletModule,
    TopupModule,
    InvoiceModule,
    WithdrawalModule,
    EarningsModule,
    FinanceModule,
    ConversationModule,
    RealtimeModule,
    ConsultationMessagesModule,
    ConsultationCallModule,
    AssistantDataModule,
    // Hùng: promotion fund + voucher campaigns (accountant-voucher.md V1).
    PromotionModule,
    FeePromotionModule,
    // Hoàng: who did what with the money (accountant-voucher.md K2).
    AuditLogModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: AppThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(LocaleMiddleware, RequestOriginMiddleware).forRoutes('*');
  }
}
