import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { NotificationModule } from '../notification/notification.module';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';
import { PracticeArea } from '../practice-area/entities/practice-area.entity';
import { User } from '../user/entities/user.entity';
import { LawyerFeePromotionMember } from './entities/lawyer-fee-promotion-member.entity';
import { LawyerFeePromotion } from './entities/lawyer-fee-promotion.entity';
import { FeePromotionAdminController } from './fee-promotion-admin.controller';
import { FeePromotionNoticeService } from './fee-promotion-notice.service';
import { FeePromotionService } from './fee-promotion.service';

// Fee programmes for lawyers (accountant-voucher.md § B8 L2). Lawyer and
// Consultation import it for the fee a hire is charged.
@Module({
  imports: [
    TypeOrmModule.forFeature([
      LawyerFeePromotion,
      LawyerFeePromotionMember,
      PracticeArea,
      User,
    ]),
    AuditLogModule,
    NotificationModule,
    PlatformSettingsModule,
  ],
  controllers: [FeePromotionAdminController],
  providers: [FeePromotionService, FeePromotionNoticeService],
  exports: [FeePromotionService],
})
export class FeePromotionModule {}
