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

// Where the consultation's money is (phase2-data-model.md §6), separate from
// its lifecycle status. Mirrors consultations_settlementstatus_enum
// (AddSettlementAndEventsToConsultations1700000000040).
export enum SettlementStatus {
  HELD = 'held',
  RELEASED = 'released',
  SETTLED = 'settled',
  REFUNDED = 'refunded',
  PARTIALLY_REFUNDED = 'partially_refunded',
}

// ConsultationEvents.type — a plain varchar, so later steps add their types
// here without a migration (full list in phase2-data-model.md §3.2).
export enum ConsultationEventType {
  // metadata: { from, to } (from is null on creation)
  STATUS_CHANGED = 'status_changed',
}
