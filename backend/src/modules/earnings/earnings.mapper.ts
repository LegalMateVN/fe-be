import { Consultation } from '../consultation/entities/consultation.entity';
import { SettlementStatus } from '../consultation/enums/consultation.enums';

// What the lawyer has made, and where it currently sits. The two balances
// come from the wallet, everything else from the consultations themselves:
// each one keeps the price, fee and earning it was hired at
// (phase2-data-model.md §3.2), so this never has to recompute a fee that
// may have changed since.
export interface EarningsSummary {
  // Theirs to withdraw now.
  available: number;
  // Released but still inside the dispute window (§6).
  pending: number;
  // When the earliest of those becomes withdrawable; null when none wait.
  nextSettleAt: Date | null;
  // Earned over all time: released and settled consultations.
  totalEarned: number;
  // What the platform took from those same consultations.
  totalFee: number;
  completedCount: number;
  // Price held in ESCROW for consultations still under way: not earned
  // yet, and not theirs if the client cancels.
  upcomingEarning: number;
  upcomingCount: number;
}

export interface EarningsRow {
  consultationSlug: string;
  serviceName: string;
  clientName: string;
  startAt: Date;
  completedAt: Date | null;
  price: number;
  // The fee charged and the standard one at hire time: lower while the
  // new-lawyer fee ran (accountant-voucher.md § B8 L1).
  platformFeePercent: number;
  standardFeePercent: number;
  // The fee programme it was hired at (§ B8 L2), for "5% · Tháng đất đai".
  feePromotionName: string | null;
  platformFee: number;
  lawyerEarning: number;
  settlementStatus: SettlementStatus;
  // Only for a released earning: the day it becomes withdrawable.
  settleAt: Date | null;
}

export function toEarningsRow(consultation: Consultation): EarningsRow {
  return {
    consultationSlug: consultation.slug,
    serviceName: consultation.serviceName,
    clientName: consultation.user.name,
    startAt: consultation.startAt,
    completedAt: consultation.completedAt,
    price: consultation.price,
    platformFeePercent: consultation.platformFeePercent,
    standardFeePercent: consultation.standardFeePercent,
    feePromotionName: consultation.feePromotion?.name ?? null,
    platformFee: consultation.platformFee,
    lawyerEarning: consultation.lawyerEarning,
    settlementStatus: consultation.settlementStatus,
    settleAt: consultation.settleAt,
  };
}

// A calendar unit the per-period totals are grouped by (Postgres
// date_trunc names).
export type EarningsPeriod = 'day' | 'week' | 'month';

// What the ledger says one period earned: `earned` and `fee` are net of the
// part a dispute gave back, like EarningsSummary.totalEarned / totalFee.
export interface EarningsPeriodTotal {
  period: string;
  earned: number;
  fee: number;
  releasedCount: number;
}
