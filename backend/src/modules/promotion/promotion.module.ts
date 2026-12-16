import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { NotificationModule } from '../notification/notification.module';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';
import { TopupModule } from '../topup/topup.module';
import { User } from '../user/entities/user.entity';
import { WalletTransaction } from '../wallet/entities/wallet-transaction.entity';
import { WalletModule } from '../wallet/wallet.module';
import { PromotionFunding } from './entities/promotion-funding.entity';
import { UserVoucher } from './entities/user-voucher.entity';
import { VoucherCampaign } from './entities/voucher-campaign.entity';
import { PromotionFundAdminController } from './promotion-fund-admin.controller';
import { PromotionFundService } from './promotion-fund.service';
import { PromotionReportAdminController } from './promotion-report-admin.controller';
import { PromotionReportService } from './promotion-report.service';
import { UserVoucherAdminController } from './user-voucher-admin.controller';
import { UserVoucherService } from './user-voucher.service';
import { VoucherCampaignAdminController } from './voucher-campaign-admin.controller';
import { VoucherCampaignService } from './voucher-campaign.service';
import { VoucherController } from './voucher.controller';

// The promotion fund and voucher campaigns (accountant-voucher.md § B2–B4,
// step V1). VoucherCampaignService is exported for hiring with a voucher
// (V3): consumeBudget / releaseBudget, next to WalletService's
// holdVoucherSubsidy. Vouchers in clients' hands (V2): UserVoucherService,
// the client's "Ví voucher" and the admin's hand-out; exported for hiring
// with one and giving it back on a refund (V3).
@Module({
  imports: [
    TypeOrmModule.forFeature([
      PromotionFunding,
      VoucherCampaign,
      UserVoucher,
      WalletTransaction,
      User,
    ]),
    WalletModule,
    NotificationModule,
    // PayOS for paying into the fund, and its webhook.
    TopupModule,
    AuditLogModule,
    PlatformSettingsModule,
  ],
  controllers: [
    PromotionFundAdminController,
    VoucherCampaignAdminController,
    UserVoucherAdminController,
    VoucherController,
    PromotionReportAdminController,
  ],
  providers: [
    PromotionFundService,
    VoucherCampaignService,
    UserVoucherService,
    PromotionReportService,
  ],
  exports: [VoucherCampaignService, UserVoucherService],
})
export class PromotionModule {}
