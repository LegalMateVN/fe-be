import type { TranslationKey } from "@/lib/i18n/translations";
import { VOUCHER_MAX_PERCENT } from "@/lib/promotion";
import type { VoucherDiscountType } from "@/types/promotion";

// The voucher campaign form's checks, field by field, so every refusal
// says why (accountant-voucher.md § B3, B6). Mirrors
// backend/src/modules/promotion/voucher.rules.ts (findCampaignViolation)
// and the DTO's limits; the backend checks everything again.

export const VOUCHER_MIN_FIXED = 1_000;
export const VOUCHER_MAX_QUOTA = 1_000_000;
export const VOUCHER_MAX_BUDGET = 1_000_000_000;
const CODE_PATTERN = /^[A-Z0-9]{4,20}$/;

export type CampaignField =
  | "name"
  | "code"
  | "discountValue"
  | "maxDiscount"
  | "minPrice"
  | "quota"
  | "budget"
  | "startsAt"
  | "endsAt";

// In the order the form shows them (the first wrong one gets the focus).
export const CAMPAIGN_FIELDS: CampaignField[] = [
  "name",
  "code",
  "discountValue",
  "maxDiscount",
  "minPrice",
  "quota",
  "budget",
  "startsAt",
  "endsAt",
];

export interface CampaignFormValues {
  name: string;
  code: string;
  discountType: VoucherDiscountType;
  discountValue: string;
  maxDiscount: string;
  minPrice: string;
  capAtPlatformFee: boolean;
  quota: string;
  budget: string;
  // <input type="datetime-local"> values, local time.
  startsAt: string;
  endsAt: string;
}

export interface CampaignContext {
  // The platform's standard fee, %; null while unknown (not loaded).
  platformFeePercent: number | null;
  // The most a lawyer may charge for a service; null while unknown.
  maxServicePrice: number | null;
  // What the promotion fund can still promise; null while unknown.
  fundFree: number | null;
  now: Date;
}

export type IssueParams = Record<string, string | number>;
export type Issue = { key: TranslationKey; params?: IssueParams };
// Money goes out as a number and is formatted by the form.
export type MoneyKeys = readonly string[];

export interface CampaignCheck {
  errors: Partial<Record<CampaignField, Issue>>;
  // Allowed, but the admin should know (amber, never blocks saving).
  warnings: Issue[];
}

// A whole number typed in a number field, or null ("", "1.5", "abc").
function whole(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "" || !/^-?\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) ? value : null;
}

function localTime(raw: string): number | null {
  if (!raw) return null;
  const time = new Date(raw).getTime();
  return Number.isNaN(time) ? null : time;
}

export function checkCampaignForm(
  values: CampaignFormValues,
  context: CampaignContext,
): CampaignCheck {
  const errors: CampaignCheck["errors"] = {};
  const warnings: Issue[] = [];
  const isPercent = values.discountType === "percent";
  const fee = context.platformFeePercent;

  if (values.name.trim() === "") {
    errors.name = { key: "vouchers.errName" };
  }

  const code = values.code.trim().toUpperCase();
  if (code !== "" && !CODE_PATTERN.test(code)) {
    errors.code = { key: "vouchers.errCode" };
  }

  const discount = whole(values.discountValue);
  if (discount === null) {
    errors.discountValue = { key: "vouchers.errDiscountWhole" };
  } else if (isPercent) {
    if (discount < 1 || discount > VOUCHER_MAX_PERCENT) {
      errors.discountValue = {
        key: "vouchers.errPercentRange",
        params: { percent: VOUCHER_MAX_PERCENT },
      };
    } else if (fee !== null && discount > fee) {
      if (values.capAtPlatformFee) {
        // Capped at the fee, the client would never get the promised %.
        errors.discountValue = {
          key: "vouchers.errPercentAboveFee",
          params: { fee },
        };
      } else {
        warnings.push({
          key: "vouchers.warnPercentUncapped",
          params: { fee },
        });
      }
    }
  } else if (discount < VOUCHER_MIN_FIXED) {
    errors.discountValue = {
      key: "vouchers.errFixedMin",
      params: { min: VOUCHER_MIN_FIXED },
    };
  }

  let maxDiscount: number | null = null;
  if (isPercent && values.maxDiscount.trim() !== "") {
    maxDiscount = whole(values.maxDiscount);
    if (maxDiscount === null || maxDiscount < VOUCHER_MIN_FIXED) {
      errors.maxDiscount = {
        key: "vouchers.errMaxDiscount",
        params: { min: VOUCHER_MIN_FIXED },
      };
      maxDiscount = null;
    }
  }

  const minPrice =
    values.minPrice.trim() === "" ? 0 : whole(values.minPrice);
  if (minPrice === null || minPrice < 0) {
    errors.minPrice = { key: "vouchers.errMinPrice" };
  } else if (
    context.maxServicePrice !== null &&
    minPrice > context.maxServicePrice
  ) {
    errors.minPrice = {
      key: "vouchers.errMinPriceTooHigh",
      params: { max: context.maxServicePrice },
    };
  }

  const quota = whole(values.quota);
  if (quota === null || quota < 1 || quota > VOUCHER_MAX_QUOTA) {
    errors.quota = {
      key: "vouchers.errQuota",
      params: { limit: VOUCHER_MAX_QUOTA.toLocaleString("vi-VN") },
    };
  }

  const budget = whole(values.budget);
  if (budget === null || budget < 1) {
    errors.budget = { key: "vouchers.errBudget" };
  } else if (budget > VOUCHER_MAX_BUDGET) {
    errors.budget = {
      key: "vouchers.errBudgetMax",
      params: { max: VOUCHER_MAX_BUDGET },
    };
  } else if (!isPercent && discount !== null && budget < discount) {
    errors.budget = {
      key: "vouchers.errBudgetTooSmall",
      params: { amount: discount },
    };
  }

  const startsAt = localTime(values.startsAt);
  const endsAt = localTime(values.endsAt);
  if (startsAt === null) {
    errors.startsAt = { key: "vouchers.errDate" };
  }
  if (endsAt === null) {
    errors.endsAt = { key: "vouchers.errDate" };
  } else if (startsAt !== null && endsAt <= startsAt) {
    errors.endsAt = { key: "vouchers.errPeriod" };
  } else if (endsAt <= context.now.getTime()) {
    errors.endsAt = { key: "vouchers.errEndPast" };
  }

  // ── What is allowed but worth knowing ────────────────────────────────

  // A fixed amount is clamped per session: to half the price (the law)
  // and, when capped, to the platform's fee on it.
  if (!isPercent && discount !== null && !errors.discountValue) {
    const half = discount * 2;
    const forFee =
      values.capAtPlatformFee && fee !== null && fee > 0
        ? Math.ceil((discount * 100) / fee)
        : 0;
    const fullFrom = Math.max(half, forFee);
    if ((minPrice ?? 0) < fullFrom) {
      warnings.push(
        forFee > half
          ? {
              key: "vouchers.warnFixedAboveFee",
              params: { fee: fee!, from: fullFrom, amount: discount },
            }
          : {
              key: "vouchers.warnFixedHalf",
              params: { from: fullFrom, amount: discount },
            },
      );
    }
  }

  if (isPercent && !errors.discountValue && maxDiscount === null) {
    warnings.push({ key: "vouchers.warnNoMaxDiscount" });
  }

  // The budget against the quota, when a voucher's most is known.
  const perVoucher = isPercent ? maxDiscount : discount;
  if (
    perVoucher !== null &&
    perVoucher > 0 &&
    quota !== null &&
    !errors.quota &&
    budget !== null &&
    !errors.budget &&
    !errors.discountValue
  ) {
    const most = perVoucher * quota;
    if (budget < most && !isPercent) {
      warnings.push({
        key: "vouchers.warnBudgetShort",
        params: { count: Math.floor(budget / perVoucher), quota },
      });
    } else if (budget > most) {
      warnings.push({
        key: "vouchers.warnBudgetExcess",
        params: { quota, most },
      });
    }
  }

  if (
    budget !== null &&
    !errors.budget &&
    context.fundFree !== null &&
    budget > context.fundFree
  ) {
    warnings.push({
      key: "vouchers.warnFundShort",
      params: { free: Math.max(0, context.fundFree) },
    });
  }

  return { errors, warnings };
}

// The params that are VND amounts, to format in the reader's language.
export const MONEY_PARAMS: MoneyKeys = [
  "amount",
  "from",
  "max",
  "min",
  "most",
  "free",
];
