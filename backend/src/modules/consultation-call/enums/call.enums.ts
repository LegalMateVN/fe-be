// Values mirror the Postgres enum created in
// CreateConsultationCallSessions1700000000046.

// Why a call stopped. Always derived on the server from who ended it and
// whether it had been answered — never taken from the client
// (phase2-data-model.md §4, "Gọi điện trong phiên").
export enum CallEndReason {
  // Answered, then one of them hung up.
  HUNG_UP = 'hung_up',
  // The callee refused it before answering.
  DECLINED = 'declined',
  // The caller gave up before anyone answered.
  CANCELLED = 'cancelled',
  // Nobody answered within CALL_RING_SECONDS; closed by the sweep.
  NO_ANSWER = 'no_answer',
  // The consultation itself is over; closed by the sweep.
  SESSION_ENDED = 'session_ended',
}

// How a call ended, as the chat thread tells it (the call message,
// phase2-data-model.md §4, "Cuộc gọi trong luồng tin"). Each side words
// it for itself: "missed" is "No answer" to the one who called.
export enum CallOutcome {
  // Picked up: there is a duration.
  ANSWERED = 'answered',
  // Nobody picked up: rang out, the caller gave up, or the consultation
  // ended while it rang.
  MISSED = 'missed',
  // The one called refused it.
  DECLINED = 'declined',
}
