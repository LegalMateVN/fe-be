// The platform fee a lawyer is charged (accountant-voucher.md § B8). Only the
// percent copied onto a consultation at hire time changes: release, settle,
// dispute refunds and the earnings page all read the consultation's own
// numbers, so none of them knows about promotions.

const HOUR_MS = 60 * 60 * 1000;

// How long before the end the "24 hours left" notice goes out.
export const NEW_LAWYER_FEE_ENDING_NOTICE_HOURS = 24;

export interface NewLawyerFeeTerms {
  newLawyerFeePercent: number | null;
  newLawyerFeeEndsAt: Date | null;
}

export interface NewLawyerFeeSettings {
  platformFeePercent: number;
  newLawyerFeePercent: number;
  newLawyerPromoHours: number;
}

export interface HireFee {
  // What this consultation is charged.
  platformFeePercent: number;
  // The standard fee at the same moment.
  standardFeePercent: number;
}

export interface ActiveNewLawyerFee {
  percent: number;
  standardPercent: number;
  endsAt: Date;
}

// What a profile being approved now gets: null when the promotion is off
// (0 hours) or would not lower the fee. endingNoticeNeeded is false for a
// promotion of a day or less: the welcome already says when it ends.
export function newLawyerFeeAtApproval(
  settings: NewLawyerFeeSettings,
  now: Date,
): {
  newLawyerFeePercent: number;
  newLawyerFeeEndsAt: Date;
  endingNoticeNeeded: boolean;
} | null {
  if (
    settings.newLawyerPromoHours <= 0 ||
    settings.newLawyerFeePercent >= settings.platformFeePercent
  ) {
    return null;
  }
  return {
    newLawyerFeePercent: settings.newLawyerFeePercent,
    newLawyerFeeEndsAt: new Date(
      now.getTime() + settings.newLawyerPromoHours * HOUR_MS,
    ),
    endingNoticeNeeded:
      settings.newLawyerPromoHours > NEW_LAWYER_FEE_ENDING_NOTICE_HOURS,
  };
}

// The promotion while it runs, or null. Never above the standard fee: if
// an admin lowers the standard fee below the promised one, the lower wins.
export function activeNewLawyerFee(
  lawyer: NewLawyerFeeTerms,
  standardPercent: number,
  now: Date,
): ActiveNewLawyerFee | null {
  const { newLawyerFeePercent: percent, newLawyerFeeEndsAt: endsAt } = lawyer;
  if (percent === null || endsAt === null) return null;
  if (now.getTime() >= endsAt.getTime()) return null;
  if (percent >= standardPercent) return null;
  return { percent, standardPercent, endsAt };
}

// Fixed when the client hires, even if the consultation happens after the
// promotion ended (§ B8 L1, "Chốt lúc khách thuê").
export function hireFee(
  lawyer: NewLawyerFeeTerms,
  standardPercent: number,
  now: Date,
): HireFee {
  const promotion = activeNewLawyerFee(lawyer, standardPercent, now);
  return {
    platformFeePercent: promotion?.percent ?? standardPercent,
    standardFeePercent: standardPercent,
  };
}
