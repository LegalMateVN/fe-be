// Pure rules for what each side may do to a consultation and when
// (phase2-data-model.md §4), free of DB/Nest dependencies so they're
// unit-tested directly (consultation-lifecycle.rules.spec.ts). The handlers
// repeat the same conditions in their UPDATE … WHERE, so a request racing
// the cron can't slip through between the check and the write.

import {
  ConsultationMode,
  ConsultationStatus,
} from './enums/consultation.enums';

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;

export type CancelActor = 'client' | 'lawyer';
export type CancelViolation = 'status' | 'cutoff';

export interface CancelCheckInput {
  mode: ConsultationMode;
  status: ConsultationStatus;
  startAt: Date;
}

// The client cancels a request or an accepted booking; the lawyer only an
// accepted one (a request they don't want is rejected instead). An instant
// request can only be withdrawn before the lawyer accepts it, when it
// starts at once.
export function cancellableStatuses(
  mode: ConsultationMode,
  actor: CancelActor,
): ConsultationStatus[] {
  if (mode === ConsultationMode.INSTANT) {
    return actor === 'client' ? [ConsultationStatus.REQUESTED] : [];
  }
  return actor === 'client'
    ? [ConsultationStatus.REQUESTED, ConsultationStatus.CONFIRMED]
    : [ConsultationStatus.CONFIRMED];
}

// Last moment a scheduled consultation can be cancelled; instant ones have
// no cut-off (they can only be cancelled before they start).
export function cancelDeadline(
  consultation: Pick<CancelCheckInput, 'mode' | 'startAt'>,
  cancelCutoffMinutes: number,
): Date | null {
  if (consultation.mode === ConsultationMode.INSTANT) return null;
  return new Date(
    consultation.startAt.getTime() - cancelCutoffMinutes * MINUTE_MS,
  );
}

export function findCancelViolation(
  consultation: CancelCheckInput,
  actor: CancelActor,
  now: Date,
  cancelCutoffMinutes: number,
): CancelViolation | null {
  if (
    !cancellableStatuses(consultation.mode, actor).includes(consultation.status)
  ) {
    return 'status';
  }
  const deadline = cancelDeadline(consultation, cancelCutoffMinutes);
  if (deadline && now > deadline) return 'cutoff';
  return null;
}

// The lawyer accepts or rejects a request until respondBy.
export function canRespond(
  consultation: { status: ConsultationStatus; respondBy: Date },
  now: Date,
): boolean {
  return (
    consultation.status === ConsultationStatus.REQUESTED &&
    now < consultation.respondBy
  );
}

export type WindowWithdrawal = 'reject' | 'cancel';

// How a booking inside a window the lawyer is closing gets taken back
// (phase2-data-model.md §3.1): the way the lawyer could act on it alone —
// an open request is rejected, an accepted booking cancelled before the
// cut-off. Null once that is no longer possible (it started, it is past
// the cut-off, or the request is past respondBy and about to expire), so
// closing the window is no way round those rules.
export function windowWithdrawal(
  consultation: CancelCheckInput & { respondBy: Date },
  now: Date,
  cancelCutoffMinutes: number,
): WindowWithdrawal | null {
  if (canRespond(consultation, now)) return 'reject';
  if (!findCancelViolation(consultation, 'lawyer', now, cancelCutoffMinutes)) {
    return 'cancel';
  }
  return null;
}

// An admin may read a consultation's messages only when they are evidence
// for a decision (phase2-data-model.md §7): the time is up with no outcome
// (cancel and refund, or leave it), it is disputed, or it was reported.
// Everyone else's conversations stay between the two sides.
export function canAdminReadTranscript(
  consultation: { status: ConsultationStatus; endAt: Date },
  hasReports: boolean,
  now: Date,
): boolean {
  return (
    isAwaitingOutcome(consultation, now) ||
    consultation.status === ConsultationStatus.DISPUTED ||
    hasReports
  );
}

// Where an accepted instant consultation ends: its duration, counted from
// the moment it was accepted rather than from when it was asked for.
export function instantEnd(
  consultation: { startAt: Date; endAt: Date },
  acceptedAt: Date,
): Date {
  const duration =
    consultation.endAt.getTime() - consultation.startAt.getTime();
  return new Date(acceptedAt.getTime() + duration);
}

// The outcome can be sent once the consultation has started (early is
// fine), or after its room closed while it waits for it, and completes it.
export function canSubmitSummary(consultation: {
  status: ConsultationStatus;
}): boolean {
  return (
    consultation.status === ConsultationStatus.IN_PROGRESS ||
    consultation.status === ConsultationStatus.AWAITING_SUMMARY
  );
}

// When the room closes (§4 "Kết thúc"): the end time plus a few minutes
// (roomGraceMinutes) to finish the sentence. From then on nobody can
// message or call in it, while the lawyer can still send the outcome.
export function roomClosesAt(endAt: Date, roomGraceMinutes: number): Date {
  return new Date(endAt.getTime() + roomGraceMinutes * MINUTE_MS);
}

// The earliest end time an in-progress consultation can have and still
// have its room open at `now` — the SQL side of isRoomOpen, for
// `endAt > :value`.
export function roomOpenEndAfter(now: Date, roomGraceMinutes: number): Date {
  return new Date(now.getTime() - roomGraceMinutes * MINUTE_MS);
}

// The two of them may still talk: the consultation is running and its
// room has not closed. Also what makes a lawyer busy (§4, "Trạng thái
// sẵn sàng"): once the room closes they can take the next client while
// the outcome is still to write.
export function isRoomOpen(
  consultation: { status: ConsultationStatus; endAt: Date },
  now: Date,
  roomGraceMinutes: number,
): boolean {
  return (
    consultation.status === ConsultationStatus.IN_PROGRESS &&
    now < roomClosesAt(consultation.endAt, roomGraceMinutes)
  );
}

// The lawyer turns up by sending a message, calling, or answering a call
// once the consultation has started (§4, "Vắng mặt"); merely opening the
// room does not count. Still absent noShowCancelMinutes in, the client may
// cancel with a full refund, which counts as a no-show.
export function noShowCancelFrom(
  startAt: Date,
  noShowCancelMinutes: number,
): Date {
  return new Date(startAt.getTime() + noShowCancelMinutes * MINUTE_MS);
}

// How long before the client may cancel the lawyer is warned.
export const ABSENCE_REMINDER_LEAD_MINUTES = 5;

// When an absent lawyer is reminded: a few minutes before the client may
// cancel, and never before the start.
export function absenceReminderAt(
  startAt: Date,
  noShowCancelMinutes: number,
): Date {
  const lead = Math.min(ABSENCE_REMINDER_LEAD_MINUTES, noShowCancelMinutes);
  return new Date(startAt.getTime() + (noShowCancelMinutes - lead) * MINUTE_MS);
}

export function canCancelForAbsence(
  consultation: { status: ConsultationStatus; startAt: Date },
  lawyerPresent: boolean,
  now: Date,
  noShowCancelMinutes: number,
): boolean {
  return (
    consultation.status === ConsultationStatus.IN_PROGRESS &&
    !lawyerPresent &&
    now >= noShowCancelFrom(consultation.startAt, noShowCancelMinutes)
  );
}

// The time is up and the outcome never came (§4 "Kết thúc"): awaiting it,
// or still in progress past the end for the few minutes before the cron
// moves it. Nothing settles such a consultation on its own — the cron
// only reminds the lawyer — so the money stays held until an admin looks
// at it.
export function isAwaitingOutcome(
  consultation: { status: ConsultationStatus; endAt: Date },
  now: Date,
): boolean {
  return (
    consultation.status === ConsultationStatus.AWAITING_SUMMARY ||
    (consultation.status === ConsultationStatus.IN_PROGRESS &&
      consultation.endAt < now)
  );
}

// The released earning waits out the dispute window before it can be
// withdrawn.
export function settleAtFor(completedAt: Date, earningHoldHours: number): Date {
  return new Date(completedAt.getTime() + earningHoldHours * HOUR_MS);
}
