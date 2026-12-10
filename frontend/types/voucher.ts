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
