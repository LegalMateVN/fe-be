// Mirrors backend/src/modules/withdrawal (withdrawal.enums.ts,
// withdrawal.mapper.ts).

export type WithdrawalStatus = "pending" | "paid" | "rejected" | "cancelled";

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
}

export interface WithdrawalOptions {
  minAmount: number;
  dailyLimit: number;
  remainingToday: number;
  availableBalance: number;
}
