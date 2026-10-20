// Values mirror the Postgres enums created in CreateConsultationsTable1700000000037.

export enum ConsultationMode {
  SCHEDULED = 'scheduled',
  INSTANT = 'instant',
}

// Lifecycle in phase2-data-model.md §4.
export enum ConsultationStatus {
  REQUESTED = 'requested',
  CONFIRMED = 'confirmed',
  IN_PROGRESS = 'in_progress',
  REJECTED = 'rejected',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
  COMPLETED = 'completed',
  DISPUTED = 'disputed',
}

// The statuses that hold the lawyer's (and user's) time — the same list as
// the WHERE of the EX_Consultations_*_time constraints.
export const LIVE_CONSULTATION_STATUSES = [
  ConsultationStatus.REQUESTED,
  ConsultationStatus.CONFIRMED,
  ConsultationStatus.IN_PROGRESS,
];
