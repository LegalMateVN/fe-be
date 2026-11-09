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
}

export interface WithdrawalOptions {
  minAmount: number;
  dailyLimit: number;
  remainingToday: number;
  availableBalance: number;
}
