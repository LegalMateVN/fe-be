// Pure rules for the promotion fund and voucher campaigns
// (accountant-voucher.md § B2, B6), free of DB/Nest dependencies so they're
// unit-tested directly (voucher.rules.spec.ts).
import { VoucherDiscountType } from './enums/promotion.enums';

// The law caps a discount at half the service's price (NĐ 81/2018 as
// amended by NĐ 128/2024, § B6): the form refuses more, and every discount
// is clamped to it anyway.
export const VOUCHER_MAX_PERCENT = 50;

// The smallest fixed discount, and the smallest amount put into the fund
// or moved in a single step.
export const VOUCHER_MIN_FIXED = 1_000;
export const PROMOTION_MIN_AMOUNT = 1_000;
// One step at most (a typo guard, not a business rule).
export const PROMOTION_MAX_AMOUNT = 1_000_000_000;

// What clients type in: capitals and digits only, so it reads the same on a
// poster, in an SMS and on the phone.
export const VOUCHER_CODE_PATTERN = /^[A-Z0-9]{4,20}$/;

export interface VoucherTerms {
  discountType: VoucherDiscountType;
  discountValue: number;
  maxDiscount: number | null;
  minPrice: number;
  capAtPlatformFee: boolean;
}

// What a voucher takes off one consultation, as the backend works it out
// at hire time (V3 never trusts the client's number, § B4 step 4):
// percent or fixed, at most maxDiscount, at most half the price (§ B6) and,
// unless the accountant approved the campaign without it, at most the
// platform's fee on the session (§ B2 layer 3). 0 when the service is
// cheaper than minPrice. Whole VND, rounded down.
export function computeVoucherDiscount(
  terms: VoucherTerms,
  price: number,
  platformFee: number,
): number {
  if (price <= 0 || price < terms.minPrice) return 0;
  let discount =
    terms.discountType === VoucherDiscountType.PERCENT
      ? Math.floor((price * terms.discountValue) / 100)
      : terms.discountValue;
  if (terms.maxDiscount !== null) {
    discount = Math.min(discount, terms.maxDiscount);
  }
  discount = Math.min(
    discount,
    Math.floor((price * VOUCHER_MAX_PERCENT) / 100),
  );
  if (terms.capAtPlatformFee) discount = Math.min(discount, platformFee);
  return Math.max(0, discount);
}

// What an active campaign still holds on to: its budget minus what it
// already spent. That money is promised, even if not paid out yet.
export function committedAmount(
  campaigns: { budget: number; spentAmount: number }[],
): number {
  return campaigns.reduce(
    (sum, campaign) =>
      sum + Math.max(0, campaign.budget - campaign.spentAmount),
    0,
  );
}

// The part of the fund no campaign has been promised (§ B2, "phần còn
// trống"): what a new campaign may be approved for, or what may go back to
// PLATFORM_REVENUE.
export function freeFundAmount(
  fundBalance: number,
  activeCampaigns: { budget: number; spentAmount: number }[],
): number {
  return fundBalance - committedAmount(activeCampaigns);
}

export interface CampaignDraft extends VoucherTerms {
  code: string | null;
  quota: number;
  budget: number;
  startsAt: Date;
  endsAt: Date;
}

export type CampaignViolation =
  | 'code'
  | 'percent'
  | 'percentAboveFee'
  | 'fixed'
  | 'maxDiscount'
  | 'maxDiscountInvalid'
  | 'period'
  | 'periodOver'
  | 'budget';

export interface CampaignContext {
  // The platform's standard fee, %. A campaign capped at the platform fee
  // can never take off more than that, so promising a higher percent would
  // show the client a discount they never get.
  platformFeePercent?: number;
  // Leave out to skip the "already over" check (pure tests).
  now?: Date;
}

// What is wrong with a campaign as the admin wrote it, or null. The
// database repeats the hard limits as CHECK constraints. The web form
// (frontend/lib/voucher-campaign-form.ts) checks the same, field by field.
export function findCampaignViolation(
  draft: CampaignDraft,
  context: CampaignContext = {},
): CampaignViolation | null {
  if (draft.code !== null && !VOUCHER_CODE_PATTERN.test(draft.code)) {
    return 'code';
  }
  if (draft.discountType === VoucherDiscountType.PERCENT) {
    if (
      !Number.isInteger(draft.discountValue) ||
      draft.discountValue < 1 ||
      draft.discountValue > VOUCHER_MAX_PERCENT
    ) {
      return 'percent';
    }
    if (
      draft.capAtPlatformFee &&
      context.platformFeePercent !== undefined &&
      draft.discountValue > context.platformFeePercent
    ) {
      return 'percentAboveFee';
    }
    if (
      draft.maxDiscount !== null &&
      (!Number.isSafeInteger(draft.maxDiscount) ||
        draft.maxDiscount < VOUCHER_MIN_FIXED)
    ) {
      return 'maxDiscountInvalid';
    }
  } else {
    if (
      !Number.isSafeInteger(draft.discountValue) ||
      draft.discountValue < VOUCHER_MIN_FIXED
    ) {
      return 'fixed';
    }
    if (draft.maxDiscount !== null) return 'maxDiscount';
  }
  if (
    Number.isNaN(draft.startsAt.getTime()) ||
    Number.isNaN(draft.endsAt.getTime()) ||
    draft.startsAt.getTime() >= draft.endsAt.getTime()
  ) {
    return 'period';
  }
  if (context.now && draft.endsAt.getTime() <= context.now.getTime()) {
    return 'periodOver';
  }
  // At least one voucher must fit in the budget.
  const smallest =
    draft.discountType === VoucherDiscountType.FIXED ? draft.discountValue : 1;
  if (draft.budget < smallest) return 'budget';
  return null;
}

// "LEGAL50k " → "LEGAL50K"; empty → null (no public code).
export function normalizeVoucherCode(code: string | null | undefined) {
  const trimmed = code?.trim().toUpperCase() ?? '';
  return trimmed === '' ? null : trimmed;
}
