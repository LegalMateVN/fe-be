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
  // The fee programme (§ B8 L2) whose fee it is; null for the standard or
  // the new-lawyer fee.
  feePromotionId: number | null;
}

// A running fee programme the lawyer is in (§ B8 L2), as
// FeePromotionService reads it.
export interface FeePromotionOffer {
  id: number;
  name: string;
  percent: number;
  endsAt: Date;
  // The lawyer's limit at this fee, and what is left of it; null = none.
  maxConsultations: number | null;
  remaining: number | null;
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

// The programmes that would lower this lawyer's fee now, lowest fee first
// (then the one ending soonest): still running, below the standard fee,
// and with consultations left under the lawyer's limit.
export function usableFeePromotions(
  offers: readonly FeePromotionOffer[],
  standardPercent: number,
  now: Date,
): FeePromotionOffer[] {
  return offers
    .filter(
      (offer) =>
        offer.endsAt.getTime() > now.getTime() &&
        offer.percent < standardPercent &&
        offer.remaining !== 0,
    )
    .sort(
      (a, b) =>
        a.percent - b.percent ||
        a.endsAt.getTime() - b.endsAt.getTime() ||
        a.id - b.id,
    );
}

// Fixed when the client hires, even if the consultation happens after the
// promotion ended (§ B8 L1, "Chốt lúc khách thuê"). With several, the
// lowest fee wins, never a sum (§ B8 L2); on a tie the new-lawyer fee is
// used, so no programme's limit is spent for nothing.
export function hireFee(
  lawyer: NewLawyerFeeTerms,
  standardPercent: number,
  now: Date,
  offers: readonly FeePromotionOffer[] = [],
): HireFee {
  const newLawyer = activeNewLawyerFee(lawyer, standardPercent, now);
  const [programme] = usableFeePromotions(offers, standardPercent, now);
  if (programme && (!newLawyer || programme.percent < newLawyer.percent)) {
    return {
      platformFeePercent: programme.percent,
      standardFeePercent: standardPercent,
      feePromotionId: programme.id,
    };
  }
  return {
    platformFeePercent: newLawyer?.percent ?? standardPercent,
    standardFeePercent: standardPercent,
    feePromotionId: null,
  };
}
