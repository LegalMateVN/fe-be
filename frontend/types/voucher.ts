import type { VoucherAppliesTo, VoucherDiscountType } from "@/types/promotion";

// Vouchers in clients' hands (accountant-voucher.md § B4 step 3, V2).
// Mirrors backend/src/modules/promotion/user-voucher.mapper.ts.

export type UserVoucherStatus = "available" | "used" | "expired";
export type UserVoucherSource = "code" | "granted";
export type VoucherAudience =
  | "all"
  | "registered_since"
  | "never_hired"
  | "emails";

// One voucher in the client's "Ví voucher" (GET /vouchers).
export interface MyVoucher {
  id: number;
  status: UserVoucherStatus;
  source: UserVoucherSource;
  campaignId: number;
  name: string;
  description: string | null;
  code: string | null;
  discountType: VoucherDiscountType;
  discountValue: number;
  maxDiscount: number | null;
  minPrice: number;
  appliesTo: VoucherAppliesTo;
  firstBookingOnly: boolean;
  startsAt: string;
  endsAt: string;
  usedAt: string | null;
  createdAt: string;
}

// Why a voucher can't be spent on this hire (V3).
export type VoucherUnusableReason =
  | "over"
  | "notStarted"
  | "mode"
  | "firstBookingOnly"
  | "minPrice";

// One of the client's vouchers at the booking step (GET
// /consultations/voucher-options): what it would take off this hire.
export interface VoucherOption extends MyVoucher {
  // 0 when it can't be used.
  discountAmount: number;
  unusableReason: VoucherUnusableReason | null;
}

// Usable ones first, biggest discount first: the first is the suggestion.
export interface VoucherOptions {
  price: number;
  items: VoucherOption[];
}

// One client holding a campaign's voucher (GET
// /admin/voucher-campaigns/:id/vouchers).
export interface CampaignVoucher {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  status: UserVoucherStatus;
  source: UserVoucherSource;
  usedAt: string | null;
  createdAt: string;
}

export interface GrantVouchersPayload {
  audience: VoucherAudience;
  registeredSince?: string;
  emails?: string[];
}

export interface GrantVouchersResult {
  granted: number;
  alreadyHad: number;
  skipped: number;
  notFound: string[];
}
