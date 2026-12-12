import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConsultationModule } from '../consultation/consultation.module';
import { FeePromotionModule } from '../fee-promotion/fee-promotion.module';
import { MailModule } from '../mail/mail.module';
import { MinioModule } from '../minio/minio.module';
import { NotificationModule } from '../notification/notification.module';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';
import { PracticeAreaModule } from '../practice-area/practice-area.module';
import { ReviewModule } from '../review/review.module';
import { UserModule } from '../user/user.module';
import { Consultation } from '../consultation/entities/consultation.entity';
import { LawyerAvailability } from './entities/lawyer-availability.entity';
import { LawyerDocument } from './entities/lawyer-document.entity';
import { LawyerExperience } from './entities/lawyer-experience.entity';
import { LawyerProfile } from './entities/lawyer-profile.entity';
import { LawyerService } from './entities/lawyer-service.entity';
import { LawyerVerificationRequest } from './entities/lawyer-verification-request.entity';
import { LawyerAdminController } from './lawyer-admin.controller';
import { LawyerAdminService } from './lawyer-admin.service';
import { LawyerAvailabilityService } from './lawyer-availability.service';
import { LawyerCredentialUpdateService } from './lawyer-credential-update.service';
import { LawyerDocumentPublicController } from './lawyer-document-public.controller';
import { LawyerDocumentService } from './lawyer-document.service';
import { LawyerDirectoryService } from './lawyer-directory.service';
import { LawyerController } from './lawyer.controller';
import { LawyerMeController } from './lawyer-me.controller';
import { LawyerOfferingService } from './lawyer-offering.service';
import { LawyerPresenceService } from './lawyer-presence.service';
import { LawyerProfileService } from './lawyer-profile.service';
import { LawyerScheduleController } from './lawyer-schedule.controller';
import { NewLawyerFeeNoticeService } from './new-lawyer-fee-notice.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LawyerProfile,
      LawyerExperience,
      LawyerDocument,
      LawyerVerificationRequest,
      LawyerService,
      LawyerAvailability,
      // Read-only: presence derives `busy` from a consultation in
      // progress (see LawyerPresenceService).
      Consultation,
    ]),
    UserModule,
    MinioModule,
    PracticeAreaModule,
    NotificationModule,
    PlatformSettingsModule,
    ConsultationModule,
    ReviewModule,
    MailModule,
    FeePromotionModule,
  ],
  // Order matters: LawyerController's ':slug' must come after the fixed
  // 'lawyers/me' and 'lawyers/documents' paths.
  controllers: [
    LawyerMeController,
    LawyerScheduleController,
    LawyerAdminController,
    LawyerDocumentPublicController,
    LawyerController,
  ],
  providers: [
    LawyerPresenceService,
    LawyerProfileService,
    LawyerDocumentService,
    LawyerAdminService,
    LawyerCredentialUpdateService,
    LawyerDirectoryService,
    LawyerOfferingService,
    LawyerAvailabilityService,
    NewLawyerFeeNoticeService,
  ],
  // AuthModule uses LawyerProfileService.registerLawyer; RealtimeModule
  // keeps a lawyer online from their tabs' heartbeat; AssistantDataModule
  // reads a lawyer's own open hours.
  exports: [
    LawyerProfileService,
    LawyerPresenceService,
    LawyerDirectoryService,
  ],
})
export class LawyerModule {}
