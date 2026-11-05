// Mirrors backend/src/modules/finance (finance.mapper.ts).

import type { ConsultationStatus } from "@/types/consultation";
import type { WalletTransactionType } from "@/types/wallet";

export interface FinanceSummary {
  // Where the money sits.
  escrowBalance: number;
  platformRevenue: number;
  ownerBalance: number;
  ownerPendingBalance: number;
  // What has flowed in and out since the beginning.
  totalTopup: number;
  totalWithdrawalPayout: number;
  totalAccountDeletionRefund: number;
  netAdjustment: number;
  totalPlatformFee: number;
  // What is waiting for someone.
  pendingWithdrawalCount: number;
  pendingWithdrawalAmount: number;
  // Held for a consultation whose time is up with no outcome sent: money
  // nothing moves on its own.
  overdueConsultationCount: number;
  overdueConsultationAmount: number;
  // §6's invariant; false means the ledger and the balances have drifted.
  walletsTotal: number;
  expectedTotal: number;
  balanced: boolean;
}

export interface FinanceTransaction {
  id: number;
  type: WalletTransactionType;
  direction: "debit" | "credit";
  bucket: "available" | "pending";
  amount: number;
  balanceAfter: number;
  refType: string | null;
  refId: number | null;
  note: string | null;
  createdAt: string;
  // One of the two: a system wallet's code, or the owner behind it.
  walletCode: string | null;
  ownerId: number | null;
  ownerName: string | null;
  ownerEmail: string | null;
}

// A consultation whose price is still in ESCROW. overdueSince is set once
// its time is up and the lawyer hasn't sent the outcome.
export interface HeldConsultation {
  slug: string;
  serviceName: string;
  clientName: string;
  lawyerName: string;
  startAt: string;
  endAt: string;
  status: ConsultationStatus;
  price: number;
  overdueSince: string | null;
}
