import type { TranslationKey } from "@/lib/i18n/translations";
import { WITHDRAWAL_STATUS_BADGE } from "@/lib/withdrawal";
import type {
  PromotionFundingSource,
  PromotionFundingStatus,
  VoucherAppliesTo,
  VoucherCampaign,
  VoucherCampaignStatus,
} from "@/types/promotion";

// Mirrors backend/src/modules/promotion/voucher.rules.ts.
export const VOUCHER_MAX_PERCENT = 50;

export const FUNDING_SOURCE_LABEL: Record<
  PromotionFundingSource,
  TranslationKey
> = {
  payos: "promotionFund.sourcePayos",
  manual: "promotionFund.sourceManual",
  revenue: "promotionFund.sourceRevenue",
};

export const FUNDING_STATUS_LABEL: Record<
  PromotionFundingStatus,
  TranslationKey
> = {
  pending: "promotionFund.statusPending",
  paid: "promotionFund.statusPaid",
  cancelled: "promotionFund.statusCancelled",
  expired: "promotionFund.statusExpired",
  failed: "promotionFund.statusFailed",
};

export const FUNDING_STATUS_BADGE: Record<PromotionFundingStatus, string> = {
  pending: WITHDRAWAL_STATUS_BADGE.pending,
  paid: WITHDRAWAL_STATUS_BADGE.paid,
  cancelled: WITHDRAWAL_STATUS_BADGE.cancelled,
  expired: WITHDRAWAL_STATUS_BADGE.cancelled,
  failed: WITHDRAWAL_STATUS_BADGE.rejected,
};

export const CAMPAIGN_STATUS_LABEL: Record<
  VoucherCampaignStatus,
  TranslationKey
> = {
  draft: "vouchers.statusDraft",
  pending_approval: "vouchers.statusPendingApproval",
  active: "vouchers.statusActive",
  rejected: "vouchers.statusRejected",
  ended: "vouchers.statusEnded",
};

export const CAMPAIGN_STATUS_BADGE: Record<VoucherCampaignStatus, string> = {
  draft: WITHDRAWAL_STATUS_BADGE.cancelled,
  pending_approval: WITHDRAWAL_STATUS_BADGE.pending,
  active: WITHDRAWAL_STATUS_BADGE.paid,
  rejected: WITHDRAWAL_STATUS_BADGE.rejected,
  ended: WITHDRAWAL_STATUS_BADGE.processing,
};

export const APPLIES_TO_LABEL: Record<VoucherAppliesTo, TranslationKey> = {
  all: "vouchers.appliesAll",
  scheduled: "vouchers.appliesScheduled",
  instant: "vouchers.appliesInstant",
};

// "50.000 ₫" or "10% (tối đa 30.000 ₫)".
export function discountLabel(
  campaign: Pick<VoucherCampaign, "discountType" | "discountValue" | "maxDiscount">,
  vnd: (amount: number) => string,
  upTo: string,
): string {
  if (campaign.discountType === "fixed") return vnd(campaign.discountValue);
  const percent = `${campaign.discountValue}%`;
  return campaign.maxDiscount
    ? `${percent} (${upTo} ${vnd(campaign.maxDiscount)})`
    : percent;
}
