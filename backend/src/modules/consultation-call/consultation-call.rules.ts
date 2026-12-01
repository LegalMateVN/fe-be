// Pure rules for the calls of a consultation (phase2-data-model.md §4,
// "Gọi điện trong phiên"), free of DB/Nest dependencies so they are
// unit-tested directly (consultation-call.rules.spec.ts). The service
// repeats the same conditions in its UPDATE … WHERE, so a request racing
// the sweep cron cannot slip through between the check and the write.

import { isRoomOpen } from '../consultation/consultation-lifecycle.rules';
import { ConsultationStatus } from '../consultation/enums/consultation.enums';
import { ConsultationChannel } from '../consultation/enums/consultation.enums';
import { CallEndReason, CallOutcome } from './enums/call.enums';

// How long a call rings before the sweep closes it as unanswered. A code
// constant and not a PlatformSettings row: it is a technical detail of
// the call, not a policy like the cancellation cut-off or the dispute
// window.
export const CALL_RING_SECONDS = 45;

// The uid each side joins the Agora channel with. A role, not an account
// id: the uid is visible to the other participant, and the roles are
// something they already know about each other. Two tabs of the same
// person therefore share a uid and Agora drops the older one — which is
// what should happen to a call picked up elsewhere.
export const CLIENT_UID = 1;
export const LAWYER_UID = 2;

// Why the call button is off, or null when it works. Worded for the
// frontend, same as the chat's SendBlockedReason.
export type CallBlockedReason =
  'calls_unavailable' | 'not_a_call_service' | 'not_in_progress';

export interface CallableConsultation {
  channel: ConsultationChannel;
  status: ConsultationStatus;
  endAt: Date;
}

// What the consultation itself allows is decided before what the
// deployment can do, so a chat-only room never explains itself with
// "calling is off": only a room that really could call says that.
//
// The service pays for what was hired (`channel`), and only while the
// consultation is actually running — the room opens `joinEarlyMinutes`
// early for messages (§1), but a call eats into the consultation's own
// time — and its room is open: calls close with the messages,
// `roomGraceMinutes` after the end (§4, "Kết thúc"). Agora comes last
// because a call needs a real media server: unlike chat there is no
// fallback, so with Agora off the button is off.
export function findCallBlock(
  consultation: CallableConsultation | null,
  callsAvailable: boolean,
  now: Date,
  roomGraceMinutes: number,
): CallBlockedReason | null {
  if (!consultation) return 'not_in_progress';
  if (consultation.channel !== ConsultationChannel.CALL) {
    return 'not_a_call_service';
  }
  if (!isRoomOpen(consultation, now, roomGraceMinutes)) {
    return 'not_in_progress';
  }
  if (!callsAvailable) return 'calls_unavailable';
  return null;
}

export function uidFor(isLawyer: boolean): number {
  return isLawyer ? LAWYER_UID : CLIENT_UID;
}

// Who hung up, in the only three ways a person can end a call. The sweep
// cron uses NO_ANSWER / SESSION_ENDED instead.
export function endReasonFor(input: {
  answered: boolean;
  endedByCaller: boolean;
}): CallEndReason {
  if (input.answered) return CallEndReason.HUNG_UP;
  return input.endedByCaller ? CallEndReason.CANCELLED : CallEndReason.DECLINED;
}

// What they actually talked for. Ringing time is not talking time, so a
// call nobody answered is 0 rather than null — the column is only ever
// null while the call is still open.
export function callDurationSeconds(
  answeredAt: Date | null,
  endedAt: Date,
): number {
  if (!answeredAt) return 0;
  return Math.max(
    0,
    Math.round((endedAt.getTime() - answeredAt.getTime()) / 1000),
  );
}

// The moment an unanswered call stops ringing.
export function ringingExpiresAt(startedAt: Date): Date {
  return new Date(startedAt.getTime() + CALL_RING_SECONDS * 1000);
}

// A missed call is worth a bell: the caller gave up, or nobody picked up
// in time. A refusal is not — the callee knows, and the caller sees it in
// the room.
export function isMissedCall(reason: CallEndReason): boolean {
  return (
    reason === CallEndReason.CANCELLED || reason === CallEndReason.NO_ANSWER
  );
}

// What the thread says of a closed call. Answered wins over how it ended:
// a call the consultation's end cut off still had a conversation in it.
export function callOutcome(
  answered: boolean,
  reason: CallEndReason,
): CallOutcome {
  if (answered) return CallOutcome.ANSWERED;
  if (reason === CallEndReason.DECLINED) return CallOutcome.DECLINED;
  return CallOutcome.MISSED;
}
