// Values mirror the Postgres enum created in CreateInvoices1700000000059.

// issued → cancelled (a full dispute refund) | replaced (a partial one: a
// new invoice for what the client finally paid takes its place).
export enum InvoiceStatus {
  ISSUED = 'issued',
  CANCELLED = 'cancelled',
  REPLACED = 'replaced',
}
