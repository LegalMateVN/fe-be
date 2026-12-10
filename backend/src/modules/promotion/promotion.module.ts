import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { NotificationModule } from '../notification/notification.module';
import { TopupModule } from '../topup/topup.module';
import { User } from '../user/entities/user.entity';
import { WalletTransaction } from '../wallet/entities/wallet-transaction.entity';
import { WalletModule } from '../wallet/wallet.module';
import { PromotionFunding } from './entities/promotion-funding.entity';
import { VoucherCampaign } from './entities/voucher-campaign.entity';
import { PromotionFundAdminController } from './promotion-fund-admin.controller';
import { PromotionFundService } from './promotion-fund.service';
import { VoucherCampaignAdminController } from './voucher-campaign-admin.controller';
import { VoucherCampaignService } from './voucher-campaign.service';

// The promotion fund and voucher campaigns (accountant-voucher.md § B2–B4,
// step V1). VoucherCampaignService is exported for hiring with a voucher
// (V3): consumeBudget / releaseBudget, next to WalletService's
// holdVoucherSubsidy.
@Module({
  imports: [
    TypeOrmModule.forFeature([
      PromotionFunding,
      VoucherCampaign,
      WalletTransaction,
      User,
    ]),
    WalletModule,
    NotificationModule,
    // PayOS for paying into the fund, and its webhook.
    TopupModule,
    AuditLogModule,
  ],
  controllers: [PromotionFundAdminController, VoucherCampaignAdminController],
  providers: [PromotionFundService, VoucherCampaignService],
  exports: [VoucherCampaignService],
})
export class PromotionModule {}
