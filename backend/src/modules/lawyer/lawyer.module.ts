import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MinioModule } from '../minio/minio.module';
import { NotificationModule } from '../notification/notification.module';
import { PracticeAreaModule } from '../practice-area/practice-area.module';
import { UserModule } from '../user/user.module';
import { LawyerDocument } from './entities/lawyer-document.entity';
import { LawyerExperience } from './entities/lawyer-experience.entity';
import { LawyerProfile } from './entities/lawyer-profile.entity';
import { LawyerVerificationRequest } from './entities/lawyer-verification-request.entity';
import { LawyerAdminController } from './lawyer-admin.controller';
import { LawyerAdminService } from './lawyer-admin.service';
import { LawyerCredentialUpdateService } from './lawyer-credential-update.service';
import { LawyerDocumentPublicController } from './lawyer-document-public.controller';
import { LawyerDocumentService } from './lawyer-document.service';
import { LawyerDirectoryService } from './lawyer-directory.service';
import { LawyerController } from './lawyer.controller';
import { LawyerMeController } from './lawyer-me.controller';
import { LawyerProfileService } from './lawyer-profile.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LawyerProfile,
      LawyerExperience,
      LawyerDocument,
      LawyerVerificationRequest,
    ]),
    UserModule,
    MinioModule,
    PracticeAreaModule,
    NotificationModule,
  ],
  controllers: [
    LawyerMeController,
    LawyerAdminController,
    LawyerDocumentPublicController,
    LawyerController,
  ],
  providers: [
    LawyerProfileService,
    LawyerDocumentService,
    LawyerAdminService,
    LawyerCredentialUpdateService,
    LawyerDirectoryService,
  ],
  // AuthModule uses LawyerProfileService.registerLawyer.
  exports: [LawyerProfileService],
})
export class LawyerModule {}
