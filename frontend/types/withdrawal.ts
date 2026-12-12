// Mirrors backend/src/modules/withdrawal (withdrawal.enums.ts,
// withdrawal.mapper.ts).

// `processing` means the payout is out at PayOS and its answer is not in
// yet; the money is still held (§3.3, "Chi hộ tự động").
export type WithdrawalStatus =
  | "pending"
  | "processing"
  | "paid"
  | "rejected"
  | "cancelled";

export interface BankAccount {
  id: number;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
  // Preselected on the withdrawal form; at most one per owner.
  isDefault: boolean;
  createdAt: string;
}

export interface BankAccountPayload {
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
  isDefault?: boolean;
}

// The bank details as they were when the request was made — a past request
// never changes because the account was edited or removed.
export interface BankSnapshot {
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
}

// POST /wallets/me/withdrawals/code: where the code went (masked) and
// until when it works.
export interface WithdrawalCodeSent {
  sentTo: string;
  expiresAt: string;
}

export interface Withdrawal {
  id: number;
  // LMW<id>: also the transfer note on the bank side, so the owner can
  // match their bank SMS to this request.
  code: string;
  amount: number;
  feeAmount: number;
  bankSnapshot: BankSnapshot;
  status: WithdrawalStatus;
  payoutReference: string | null;
  adminNote: string | null;
  processedAt: string | null;
  createdAt: string;
}

export interface AdminWithdrawal extends Withdrawal {
  userId: number;
  userName: string;
  userEmail: string;
  // How the automatic payout went, all null on one transferred by hand.
  payoutId: string | null;
  payoutState: string | null;
  payoutError: string | null;
  // False when this bank has no BIN, so it can only be paid by hand.
  payoutSupported: boolean;
  // How the latest payout attempt went out, and in which batch.
  payoutMethod: PayoutMethod | null;
  payoutBatchId: number | null;
  payoutBatchCode: string | null;
  // LMW<id> LEGALMATEVN, the transfer note (§ A4.3).
  transferNote: string;
}

export interface WithdrawalOptions {
  minAmount: number;
  dailyLimit: number;
  remainingToday: number;
  availableBalance: number;
}

// ── Payout batches (accountant-voucher.md § A4) ─────────────────────────

export type PayoutMethod = "payos" | "manual";

// A PayOS batch is `confirmed` once sent; `open` / `cancelled` are for the
// batches paid by hand.
export type PayoutBatchStatus = "open" | "confirmed" | "cancelled";

export interface PayoutBatch {
  id: number;
  code: string;
  method: PayoutMethod;
  status: PayoutBatchStatus;
  // What was put in the batch when it was made.
  itemCount: number;
  totalAmount: number;
  // What it pays out now: lines paid or on their way. A line that failed
  // and went back to the queue drops out (as from the statement's total).
  payoutCount: number;
  payoutAmount: number;
  bankReference: string | null;
  createdById: number;
  createdByName: string;
  confirmedById: number | null;
  confirmedAt: string | null;
  createdAt: string;
}

export interface PayoutBatchDetail extends PayoutBatch {
  items: AdminWithdrawal[];
  // VietQR codes (SVG) for the lines of an open manual batch still waiting
  // for their transfer, when the bank has a BIN (§ A4.2).
  qrCodes: { withdrawalId: number; svg: string }[];
}

// What "pay by hand as a batch" made, and what it left out.
export interface ManualBatchResult {
  batch: PayoutBatch;
  skipped: { id: number; code: string; reason: PayoutSkipReason }[];
}

// One line the accountant settles in a manual batch.
export interface ManualBatchLine {
  id: number;
  outcome: "paid" | "failed";
  bankReference?: string;
  reason?: string;
}

export type PayoutSkipReason = "notFound" | "notPending" | "bankUnsupported";

// What "pay them all through PayOS" would do, before anything is sent.
export interface PayoutBatchPreview {
  eligible: AdminWithdrawal[];
  skipped: {
    id: number;
    code: string;
    reason: PayoutSkipReason;
    request: AdminWithdrawal | null;
  }[];
  totalAmount: number;
  // Null when PayOS would not say.
  payosBalance: number | null;
  balanceEnough: boolean;
}

export type PayoutResultOutcome = "paid" | "processing" | "refused" | "skipped";

export interface PayoutBatchResult {
  batch: PayoutBatch | null;
  results: {
    id: number;
    code: string;
    outcome: PayoutResultOutcome;
    reason: string | null;
    request: AdminWithdrawal | null;
  }[];
}
