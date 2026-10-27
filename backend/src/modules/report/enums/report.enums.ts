// Values mirror the Postgres enums created in CreateReportsTable1700000000044.

// dispute_refund is the dispute: it also freezes the consultation's money
// until an admin decides (phase2-data-model.md §6).
export enum ReportCategory {
  MISCONDUCT = 'misconduct',
  QUALITY = 'quality',
  DISPUTE_REFUND = 'dispute_refund',
  OTHER = 'other',
}

export enum ReportStatus {
  OPEN = 'open',
  REVIEWING = 'reviewing',
  RESOLVED = 'resolved',
  DISMISSED = 'dismissed',
}

// Not decided yet: what UQ_Reports_open_per_category counts.
export const OPEN_REPORT_STATUSES = [ReportStatus.OPEN, ReportStatus.REVIEWING];
