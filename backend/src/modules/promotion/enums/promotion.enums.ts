// Values mirror the Postgres enums created in PromotionFund1700000000069
// (accountant-voucher.md § B2, B3).

// Where money put into the promotion fund came from.
export enum PromotionFundingSource {
  // The platform's owners paid it in through a PayOS QR code.
  PAYOS = 'payos',
  // A bank transfer to the company account the accountant recorded.
  MANUAL = 'manual',
  // Fees already earned (PLATFORM_REVENUE).
  REVENUE = 'revenue',
}

// Only a PayOS funding waits (`pending`); the other two are `paid` at once.
export enum PromotionFundingStatus {
  PENDING = 'pending',
  PAID = 'paid',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired',
  FAILED = 'failed',
}

export enum VoucherDiscountType {
  // discountValue is a percentage of the price (1..50).
  PERCENT = 'percent',
  // discountValue is an amount in VND.
  FIXED = 'fixed',
}

export enum VoucherAppliesTo {
  ALL = 'all',
  SCHEDULED = 'scheduled',
  INSTANT = 'instant',
}

// draft → pending_approval → active → ended, or → rejected → (edited)
// draft. Only the accountant approves, rejects or ends one early; only the
// admin creates, edits and submits.
export enum VoucherCampaignStatus {
  DRAFT = 'draft',
  PENDING_APPROVAL = 'pending_approval',
  ACTIVE = 'active',
  REJECTED = 'rejected',
  ENDED = 'ended',
}
