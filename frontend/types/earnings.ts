// Mirrors backend/src/modules/earnings/earnings.mapper.ts.

import type { SettlementStatus } from "@/types/consultation";

export interface EarningsSummary {
  // Theirs to withdraw now.
  available: number;
  // Released but still inside the dispute window.
  pending: number;
  // When the earliest of those arrives; null when none wait.
  nextSettleAt: string | null;
  totalEarned: number;
  totalFee: number;
  completedCount: number;
  // Held for consultations under way: not earned yet.
  upcomingEarning: number;
  upcomingCount: number;
}

export interface EarningsRow {
  consultationSlug: string;
  serviceName: string;
  clientName: string;
  startAt: string;
  completedAt: string | null;
  price: number;
  // Lower than standardFeePercent while the new-lawyer fee or a fee
  // programme ran (the programme's name then).
  platformFeePercent: number;
  standardFeePercent: number;
  feePromotionName: string | null;
  platformFee: number;
  lawyerEarning: number;
  settlementStatus: SettlementStatus;
  settleAt: string | null;
}
