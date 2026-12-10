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

// How a request was (last) sent out: handed to PayOS, or transferred by the
// accountant at the bank (accountant-voucher.md § A4.5). Null while it has
// not been sent anywhere yet. The reconcile cron asks PayOS about `payos`
// rows only, so a manual batch can use `processing` too (§ A4.2).
// Mirrors the Postgres enum created in PayoutBatches1700000000068.
export enum PayoutMethod {
  PAYOS = 'payos',
  MANUAL = 'manual',
}

// A payout batch (§ A4). A manual batch stays `open` until the accountant
// confirms each line or cancels it; a PayOS batch is `confirmed` the moment
// its orders are sent, and where each one got to is on its requests.
export enum PayoutBatchStatus {
  OPEN = 'open',
  CONFIRMED = 'confirmed',
  CANCELLED = 'cancelled',
}
