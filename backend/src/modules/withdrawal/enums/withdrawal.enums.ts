// Values mirror the Postgres enum created in CreateWithdrawalTables1700000000042.

// pending holds the money in ESCROW; the three end states are final and an
// admin only ever moves a request out of pending.
export enum WithdrawalStatus {
  PENDING = 'pending',
  PAID = 'paid',
  REJECTED = 'rejected',
  CANCELLED = 'cancelled',
}
