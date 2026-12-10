// Values mirror the Postgres enums created in CreateWalletTables1700000000039
// (account_deletion_refund added by AddAccountDeletionRefund1700000000043,
// the promotion fund's types by PromotionFund1700000000069).

// The wallets with no owner: money in transit, the platform's fees, and the
// promotion fund that pays for client vouchers (accountant-voucher.md § B2).
export enum SystemWalletCode {
  ESCROW = 'ESCROW',
  PLATFORM_REVENUE = 'PLATFORM_REVENUE',
  PROMOTION = 'PROMOTION',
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
  // ── Promotion fund (accountant-voucher.md § B2) ─────────────────────────
  // Money put into the fund from outside (PayOS or a bank transfer): one
  // credit leg, like a top-up.
  PROMOTION_FUNDING = 'promotion_funding',
  // Between the fund and PLATFORM_REVENUE, either way.
  PROMOTION_TRANSFER = 'promotion_transfer',
  // The fund pays a voucher's discount into ESCROW at hire time (V3) …
  VOUCHER_SUBSIDY = 'voucher_subsidy',
  // … and gets it back when the consultation is refunded.
  VOUCHER_SUBSIDY_REFUND = 'voucher_subsidy_refund',
}
