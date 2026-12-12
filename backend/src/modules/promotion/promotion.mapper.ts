import { WalletTransaction } from '../wallet/entities/wallet-transaction.entity';
import {
  TransactionDirection,
  WalletTransactionType,
} from '../wallet/enums/wallet.enums';
import { PromotionFunding } from './entities/promotion-funding.entity';
import { VoucherCampaign } from './entities/voucher-campaign.entity';
import {
  PromotionFundingSource,
  PromotionFundingStatus,
  VoucherAppliesTo,
  VoucherCampaignStatus,
  VoucherDiscountType,
} from './enums/promotion.enums';

// The fund at a glance (accountant-voucher.md § B7, "Quỹ khuyến mãi").
export interface PromotionFundSummary {
  balance: number;
  // Budgets of running campaigns not spent yet: promised.
  committed: number;
  // balance − committed: what a new campaign may be approved for.
  free: number;
  // Everything put in so far (PayOS, by hand, from revenue).
  totalFunded: number;
  // Net voucher subsidies paid out of the fund (refunds taken off).
  totalSubsidized: number;
  activeCampaignCount: number;
  pendingApprovalCount: number;
}

export interface PromotionFundingResponse {
  id: number;
  source: PromotionFundingSource;
  amount: number;
  status: PromotionFundingStatus;
  orderCode: number | null;
  checkoutUrl: string | null;
  expiresAt: Date | null;
  bankReference: string | null;
  note: string | null;
  createdById: number;
  createdByName: string;
  paidAt: Date | null;
  createdAt: Date;
}

// One line of the fund's ledger.
export interface PromotionLedgerEntry {
  id: number;
  type: WalletTransactionType;
  direction: TransactionDirection;
  amount: number;
  balanceAfter: number;
  refType: string | null;
  refId: number | null;
  note: string | null;
  createdByName: string | null;
  createdAt: Date;
}

export interface VoucherCampaignResponse {
  id: number;
  name: string;
  description: string | null;
  code: string | null;
  discountType: VoucherDiscountType;
  discountValue: number;
  maxDiscount: number | null;
  minPrice: number;
  capAtPlatformFee: boolean;
  appliesTo: VoucherAppliesTo;
  firstBookingOnly: boolean;
  quota: number;
  budget: number;
  usedCount: number;
  spentAmount: number;
  startsAt: Date;
  endsAt: Date;
  status: VoucherCampaignStatus;
  rejectReason: string | null;
  createdById: number;
  createdByName: string;
  approvedById: number | null;
  approvedByName: string | null;
  approvedAt: Date | null;
  endedById: number | null;
  endedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// Needs `createdBy` loaded for the name.
export function toPromotionFundingResponse(
  funding: PromotionFunding,
): PromotionFundingResponse {
  return {
    id: funding.id,
    source: funding.source,
    amount: funding.amount,
    status: funding.status,
    orderCode: funding.orderCode,
    // Only while it can still be paid.
    checkoutUrl:
      funding.status === PromotionFundingStatus.PENDING
        ? funding.checkoutUrl
        : null,
    expiresAt: funding.expiresAt,
    bankReference: funding.bankReference,
    note: funding.note,
    createdById: funding.createdById,
    createdByName: funding.createdBy?.name ?? '',
    paidAt: funding.paidAt,
    createdAt: funding.createdAt,
  };
}

export function toPromotionLedgerEntry(
  transaction: WalletTransaction,
  createdByName: string | null,
): PromotionLedgerEntry {
  return {
    id: transaction.id,
    type: transaction.type,
    direction: transaction.direction,
    amount: transaction.amount,
    balanceAfter: transaction.balanceAfter,
    refType: transaction.refType,
    refId: transaction.refId,
    note: transaction.note,
    createdByName,
    createdAt: transaction.createdAt,
  };
}

// Needs `createdBy` and `approvedBy` loaded for the names.
export function toVoucherCampaignResponse(
  campaign: VoucherCampaign,
): VoucherCampaignResponse {
  return {
    id: campaign.id,
    name: campaign.name,
    description: campaign.description,
    code: campaign.code,
    discountType: campaign.discountType,
    discountValue: campaign.discountValue,
    maxDiscount: campaign.maxDiscount,
    minPrice: campaign.minPrice,
    capAtPlatformFee: campaign.capAtPlatformFee,
    appliesTo: campaign.appliesTo,
    firstBookingOnly: campaign.firstBookingOnly,
    quota: campaign.quota,
    budget: campaign.budget,
    usedCount: campaign.usedCount,
    spentAmount: campaign.spentAmount,
    startsAt: campaign.startsAt,
    endsAt: campaign.endsAt,
    status: campaign.status,
    rejectReason: campaign.rejectReason,
    createdById: campaign.createdById,
    createdByName: campaign.createdBy?.name ?? '',
    approvedById: campaign.approvedById,
    approvedByName: campaign.approvedBy?.name ?? null,
    approvedAt: campaign.approvedAt,
    endedById: campaign.endedById,
    endedAt: campaign.endedAt,
    createdAt: campaign.createdAt,
    updatedAt: campaign.updatedAt,
  };
}
