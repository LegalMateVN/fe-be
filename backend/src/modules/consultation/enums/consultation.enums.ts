// Values mirror the Postgres enums created in CreateConsultationsTable1700000000037.

export enum ConsultationMode {
  SCHEDULED = 'scheduled',
  INSTANT = 'instant',
}

// How a consultation is held, chosen by the client when they book
// (phase2-data-model.md §3.1). Mirrors consultations_channel_enum.
//
// `chat` means messages only; `call` means the room also has a voice/video
// call in it — chat is in both, because every consultation has its room.
export enum ConsultationChannel {
  CHAT = 'chat',
  CALL = 'call',
}

// Lifecycle in phase2-data-model.md §4.
export enum ConsultationStatus {
  REQUESTED = 'requested',
  CONFIRMED = 'confirmed',
  IN_PROGRESS = 'in_progress',
  // The room closed (endAt + roomGraceMinutes) and the outcome is still to
  // come (§4, "Kết thúc"); the outcome completes it, the money stays held
  // until then.
  AWAITING_SUMMARY = 'awaiting_summary',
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
  // metadata: { kind } — 'start' before the start time (both sides), or
  // 'summary' when the time is up and the outcome is still missing (lawyer).
  // Also what keeps the cron from sending the same reminder twice.
  REMINDER_SENT = 'reminder_sent',
  SUMMARY_SUBMITTED = 'summary_submitted',
  // Written once per side while the consultation is in progress: the
  // client opening the chat room, the lawyer turning up — their first
  // message, or a call they make or answer (§4, "Vắng mặt"). The no-show
  // checks look for LAWYER_JOINED.
  USER_JOINED = 'user_joined',
  LAWYER_JOINED = 'lawyer_joined',
  // The calls of step 8 (phase2-data-model.md §4, "Gọi điện trong phiên").
  // metadata: {} on the first two, { endReason, durationSeconds } on the last.
  CALL_STARTED = 'call_started',
  CALL_ANSWERED = 'call_answered',
  CALL_ENDED = 'call_ended',
}

// SUMMARY goes out when the room closes and the consultation moves to
// awaiting_summary (§4, "Kết thúc"); the other two chase an outcome that
// is still missing an hour and a day after the end.
export enum ReminderKind {
  START = 'start',
  SUMMARY = 'summary',
  SUMMARY_HOUR = 'summary_hour',
  SUMMARY_DAY = 'summary_day',
  // The lawyer has not turned up yet (§4, "Vắng mặt"): the lawyer warned
  // a few minutes before the client may cancel, then the client told
  // they may.
  ABSENCE_LAWYER = 'absence_lawyer',
  ABSENCE_CLIENT = 'absence_client',
}

// The statuses after which nothing more happens to a consultation, except a
// dispute of a completed one (step 7).
export const PAST_CONSULTATION_STATUSES = [
  ConsultationStatus.REJECTED,
  ConsultationStatus.EXPIRED,
  ConsultationStatus.CANCELLED,
  ConsultationStatus.COMPLETED,
  ConsultationStatus.DISPUTED,
];
