// Mirrors backend/src/modules/promotion (promotion.enums.ts,
// promotion.mapper.ts): the promotion fund and voucher campaigns
// (accountant-voucher.md § B2–B4).
import type { TransactionDirection, WalletTransactionType } from "./wallet";

export interface PromotionFundSummary {
  balance: number;
  // Budgets of running campaigns not spent yet: promised.
  committed: number;
  // What a new campaign may be approved for.
  free: number;
  totalFunded: number;
  totalSubsidized: number;
  activeCampaignCount: number;
  pendingApprovalCount: number;
}

export type PromotionFundingSource = "payos" | "manual" | "revenue";

export type PromotionFundingStatus =
  | "pending"
  | "paid"
  | "cancelled"
  | "expired"
  | "failed";

export interface PromotionFunding {
  id: number;
  source: PromotionFundingSource;
  amount: number;
  status: PromotionFundingStatus;
  orderCode: number | null;
  // Only while a PayOS one can still be paid.
  checkoutUrl: string | null;
  expiresAt: string | null;
  bankReference: string | null;
  note: string | null;
  createdById: number;
  createdByName: string;
  paidAt: string | null;
  createdAt: string;
}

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
  createdAt: string;
}

export type VoucherDiscountType = "percent" | "fixed";
export type VoucherAppliesTo = "all" | "scheduled" | "instant";
export type VoucherCampaignStatus =
  | "draft"
  | "pending_approval"
  | "active"
  | "rejected"
  | "ended";

export interface VoucherCampaign {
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
  startsAt: string;
  endsAt: string;
  status: VoucherCampaignStatus;
  rejectReason: string | null;
  createdById: number;
  createdByName: string;
  approvedById: number | null;
  approvedByName: string | null;
  approvedAt: string | null;
  endedById: number | null;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// What the admin fills in (POST / PATCH /admin/voucher-campaigns).
export interface VoucherCampaignPayload {
  name: string;
  description?: string;
  code?: string;
  discountType: VoucherDiscountType;
  discountValue: number;
  maxDiscount?: number | null;
  minPrice?: number;
  capAtPlatformFee?: boolean;
  appliesTo?: VoucherAppliesTo;
  firstBookingOnly?: boolean;
  quota: number;
  budget: number;
  startsAt: string;
  endsAt: string;
}
