// Mirrors backend/src/modules/wallet (wallet.enums.ts, wallet.mapper.ts).

export type WalletTransactionType =
  | "topup"
  | "consultation_hold"
  | "consultation_refund"
  | "consultation_release"
  | "platform_fee"
  | "earning_settle"
  | "withdrawal_hold"
  | "withdrawal_refund"
  | "withdrawal_payout"
  | "account_deletion_refund"
  | "adjustment"
  // The promotion fund (accountant-voucher.md § B2).
  | "promotion_funding"
  | "promotion_transfer"
  | "voucher_subsidy"
  | "voucher_subsidy_refund";

export type TransactionDirection = "debit" | "credit";

// available = balance (spendable, withdrawable); pending = a lawyer's
// earning during the dispute window.
export type BalanceBucket = "available" | "pending";

export interface WalletSummary {
  balance: number;
  pendingBalance: number;
}

export interface WalletTransaction {
  id: number;
  type: WalletTransactionType;
  direction: TransactionDirection;
  bucket: BalanceBucket;
  amount: number;
  balanceAfter: number;
  refType: string | null;
  refId: number | null;
  note: string | null;
  createdAt: string;
}

export interface WalletAdjustmentPayload {
  // VND: positive credits, negative debits.
  amount: number;
  note: string;
}

// A client or lawyer the accountant can pick to adjust a wallet.
export interface WalletOwner {
  id: number;
  name: string;
  email: string;
  role: "user" | "lawyer";
}
