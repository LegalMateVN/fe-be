// Who a fee programme is for (accountant-voucher.md § B8 L2).
export enum FeePromotionAudience {
  ALL = 'all',
  PRACTICE_AREAS = 'practice_areas',
  LAWYERS = 'lawyers',
}

// Worked out from the dates and endedAt, never stored.
export enum FeePromotionStatus {
  SCHEDULED = 'scheduled',
  RUNNING = 'running',
  ENDED = 'ended',
}
