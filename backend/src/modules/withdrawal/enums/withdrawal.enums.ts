// Values mirror the Postgres enum created in CreateWithdrawalTables1700000000042.

// pending holds the money in ESCROW; the three end states are final and an
// admin only ever moves a request out of pending.
//
// `processing` is the one state that is neither: the payout was handed to
// PayOS and its answer is not in yet (§3.3, "Chi hộ tự động"). The money
// stays in ESCROW until PayOS says it arrived, and only the reconcile pass
// moves a row out of it.
export enum WithdrawalStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  PAID = 'paid',
  REJECTED = 'rejected',
  CANCELLED = 'cancelled',
}
