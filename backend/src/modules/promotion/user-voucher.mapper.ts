import { UserVoucher } from './entities/user-voucher.entity';
import { VoucherAppliesTo, VoucherDiscountType } from './enums/promotion.enums';
import {
  UserVoucherSource,
  UserVoucherStatus,
} from './enums/user-voucher.enums';
import { VoucherUnusableReason, voucherViewStatus } from './user-voucher.rules';

// A voucher in the client's "Ví voucher" (accountant-voucher.md § B7): the
// campaign's terms the client needs, never its budget or its cap.
export interface MyVoucherResponse {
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
  startsAt: Date;
  endsAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

// One of the client's available vouchers at the booking step (V3, § B4
// step 4): what it would take off this hire, or why it can't be used.
export interface VoucherOptionResponse extends MyVoucherResponse {
  // 0 when it can't be used.
  discountAmount: number;
  unusableReason: VoucherUnusableReason | null;
}

// The booking step's voucher list: usable ones first, biggest discount
// first, so the first is the one to suggest.
export interface VoucherOptionsResponse {
  price: number;
  items: VoucherOptionResponse[];
}

// One client holding a campaign's voucher, for the admin and the accountant.
export interface CampaignVoucherResponse {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  status: UserVoucherStatus;
  source: UserVoucherSource;
  usedAt: Date | null;
  createdAt: Date;
}

// What one hand-out did.
export interface GrantVouchersResult {
  // New vouchers, each with a bell + push.
  granted: number;
  // In the audience but already holding this campaign's voucher.
  alreadyHad: number;
  // In the audience but left out: the campaign is for a first booking and
  // they already hired.
  skipped: number;
  // Pasted addresses with no active client account behind them.
  notFound: string[];
}

// Needs `campaign` loaded.
export function toMyVoucherResponse(
  voucher: UserVoucher,
  now: Date,
): MyVoucherResponse {
  const campaign = voucher.campaign;
  return {
    id: voucher.id,
    status: voucherViewStatus(voucher.status, campaign, now),
    source: voucher.source,
    campaignId: campaign.id,
    name: campaign.name,
    description: campaign.description,
    code: campaign.code,
    discountType: campaign.discountType,
    discountValue: campaign.discountValue,
    maxDiscount: campaign.maxDiscount,
    minPrice: campaign.minPrice,
    appliesTo: campaign.appliesTo,
    firstBookingOnly: campaign.firstBookingOnly,
    startsAt: campaign.startsAt,
    endsAt: campaign.endsAt,
    usedAt: voucher.usedAt,
    createdAt: voucher.createdAt,
  };
}

// Needs `campaign` and `user` loaded.
export function toCampaignVoucherResponse(
  voucher: UserVoucher,
  now: Date,
): CampaignVoucherResponse {
  return {
    id: voucher.id,
    userId: voucher.userId,
    userName: voucher.user?.name ?? '',
    userEmail: voucher.user?.email ?? '',
    status: voucherViewStatus(voucher.status, voucher.campaign, now),
    source: voucher.source,
    usedAt: voucher.usedAt,
    createdAt: voucher.createdAt,
  };
}
