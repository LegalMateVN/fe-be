// Values mirror the Postgres enums created in CreateWalletTables1700000000039
// (account_deletion_refund added by AddAccountDeletionRefund1700000000043).

// The two wallets with no owner: money in transit and the platform's fees.
export enum SystemWalletCode {
  ESCROW = 'ESCROW',
  PLATFORM_REVENUE = 'PLATFORM_REVENUE',
}

export enum TransactionDirection {
  DEBIT = 'debit',
  CREDIT = 'credit',
}

// available = Wallets.balance (spendable, withdrawable); pending =
// Wallets.pendingBalance (a lawyer's earning during the dispute window).
export enum BalanceBucket {
  AVAILABLE = 'available',
  PENDING = 'pending',
}

// phase2-data-model.md §3.3 / §6.
export enum WalletTransactionType {
  TOPUP = 'topup',
  CONSULTATION_HOLD = 'consultation_hold',
  CONSULTATION_REFUND = 'consultation_refund',
  CONSULTATION_RELEASE = 'consultation_release',
  PLATFORM_FEE = 'platform_fee',
  EARNING_SETTLE = 'earning_settle',
  WITHDRAWAL_HOLD = 'withdrawal_hold',
  WITHDRAWAL_REFUND = 'withdrawal_refund',
  WITHDRAWAL_PAYOUT = 'withdrawal_payout',
  // What was left in the wallet of an account an admin deleted by force.
  ACCOUNT_DELETION_REFUND = 'account_deletion_refund',
  ADJUSTMENT = 'adjustment',
}
