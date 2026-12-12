import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  ConsultationMessage,
  ConsultationMessageSchema,
} from '../consultation-messages/schemas/consultation-message.schema';
import { LawyerAvailability } from '../lawyer/entities/lawyer-availability.entity';
import { LawyerService } from '../lawyer/entities/lawyer-service.entity';
import { ConversationModule } from '../conversation/conversation.module';
import { MailModule } from '../mail/mail.module';
import { NotificationModule } from '../notification/notification.module';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';
import { FeePromotionModule } from '../fee-promotion/fee-promotion.module';
import { PromotionModule } from '../promotion/promotion.module';
import { RealtimeHintModule } from '../realtime/realtime-hint.module';
import { ReportModule } from '../report/report.module';
import { ReviewModule } from '../review/review.module';
import { UserModule } from '../user/user.module';
import { WalletModule } from '../wallet/wallet.module';
import { InvoiceModule } from '../invoice/invoice.module';
import { ConsultationAdminController } from './consultation-admin.controller';
import { ConsultationBookingService } from './consultation-booking.service';
import { ConsultationLawyerController } from './consultation-lawyer.controller';
import { ConsultationLifecycleService } from './consultation-lifecycle.service';
import { ConsultationSchedulerService } from './consultation-scheduler.service';
import { ConsultationController } from './consultation.controller';
import { ConsultationService } from './consultation.service';
import { ConsultationEvent } from './entities/consultation-event.entity';
import { Consultation } from './entities/consultation.entity';

// Reads the lawyer's services and open hours through their entities rather
// than LawyerModule, which imports this module for the booked time.
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Consultation,
      ConsultationEvent,
      LawyerService,
      LawyerAvailability,
    ]),
    // Read-only, for the admin's view of a consultation's messages: the
    // chat module itself can't be imported here (it reaches back through
    // realtime and the lawyer module), the same way it reads Consultations
    // through their entity.
    MongooseModule.forFeature([
      { name: ConsultationMessage.name, schema: ConsultationMessageSchema },
    ]),
    WalletModule,
    InvoiceModule,
    NotificationModule,
    // A booking creates (or finds) the pair's chat thread.
    ConversationModule,
    PlatformSettingsModule,
    // Rings the lawyer's open tabs on an instant request (§4). Only the
    // sending half, so this does not close a circle back through
    // LawyerModule.
    RealtimeHintModule,
    UserModule,
    MailModule,
    ReviewModule,
    ReportModule,
    // Hiring with a voucher, and giving it back on a refund (V3).
    PromotionModule,
    FeePromotionModule,
  ],
  controllers: [
    ConsultationController,
    ConsultationLawyerController,
    ConsultationAdminController,
  ],
  providers: [
    ConsultationService,
    ConsultationBookingService,
    ConsultationLifecycleService,
    ConsultationSchedulerService,
  ],
  // LawyerModule reads booked time for the public schedule, and takes the
  // bookings back when a lawyer closes a window that has some.
  exports: [ConsultationService, ConsultationLifecycleService],
})
export class ConsultationModule {}
