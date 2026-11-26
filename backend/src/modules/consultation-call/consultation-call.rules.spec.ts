import { ConsultationStatus } from '../consultation/enums/consultation.enums';
import { ConsultationChannel } from '../consultation/enums/consultation.enums';
import {
  CALL_RING_SECONDS,
  CLIENT_UID,
  LAWYER_UID,
  callDurationSeconds,
  callOutcome,
  endReasonFor,
  findCallBlock,
  isMissedCall,
  ringingExpiresAt,
  uidFor,
} from './consultation-call.rules';
import { CallEndReason, CallOutcome } from './enums/call.enums';

const { IN_PROGRESS, CONFIRMED, COMPLETED } = ConsultationStatus;
const callService = (status: ConsultationStatus) => ({
  channel: ConsultationChannel.CALL,
  status,
});

describe('findCallBlock', () => {
  it('allows a call while a call consultation is running', () => {
    expect(findCallBlock(callService(IN_PROGRESS), true)).toBeNull();
  });

  it('refuses when Agora is off, since a call has no fallback', () => {
    expect(findCallBlock(callService(IN_PROGRESS), false)).toBe(
      'calls_unavailable',
    );
  });

  // Otherwise every chat room would explain itself with "calling is off"
  // on a stack that simply has no Agora account.
  it('answers about the consultation before it answers about Agora', () => {
    expect(
      findCallBlock(
        { channel: ConsultationChannel.CHAT, status: IN_PROGRESS },
        false,
      ),
    ).toBe('not_a_call_service');
    expect(findCallBlock(callService(CONFIRMED), false)).toBe(
      'not_in_progress',
    );
  });

  it('refuses a consultation hired as chat', () => {
    expect(
      findCallBlock(
        { channel: ConsultationChannel.CHAT, status: IN_PROGRESS },
        true,
      ),
    ).toBe('not_a_call_service');
  });

  // The chat room opens joinEarlyMinutes before the start (§1), but a call
  // eats into the consultation's own time, so it waits for the start.
  it('refuses before the start and after the end', () => {
    expect(findCallBlock(callService(CONFIRMED), true)).toBe('not_in_progress');
    expect(findCallBlock(callService(COMPLETED), true)).toBe('not_in_progress');
    expect(findCallBlock(null, true)).toBe('not_in_progress');
  });
});

describe('uidFor', () => {
  // A role, not an account id: the other participant can read it.
  it('is the side, not the person', () => {
    expect(uidFor(false)).toBe(CLIENT_UID);
    expect(uidFor(true)).toBe(LAWYER_UID);
    expect(CLIENT_UID).not.toBe(LAWYER_UID);
  });
});

describe('endReasonFor', () => {
  it('is a hang-up once the call was answered, by either side', () => {
    expect(endReasonFor({ answered: true, endedByCaller: true })).toBe(
      CallEndReason.HUNG_UP,
    );
    expect(endReasonFor({ answered: true, endedByCaller: false })).toBe(
      CallEndReason.HUNG_UP,
    );
  });

  it('tells giving up from refusing while it is still ringing', () => {
    expect(endReasonFor({ answered: false, endedByCaller: true })).toBe(
      CallEndReason.CANCELLED,
    );
    expect(endReasonFor({ answered: false, endedByCaller: false })).toBe(
      CallEndReason.DECLINED,
    );
  });
});

describe('callDurationSeconds', () => {
  const answeredAt = new Date('2026-11-02T03:00:00Z');

  it('counts from the moment it was answered', () => {
    expect(
      callDurationSeconds(answeredAt, new Date('2026-11-02T03:03:04Z')),
    ).toBe(184);
  });

  // Ringing is not talking.
  it('is zero when nobody answered', () => {
    expect(callDurationSeconds(null, new Date('2026-11-02T03:03:04Z'))).toBe(0);
  });

  it('never goes negative on a clock that moved backwards', () => {
    expect(
      callDurationSeconds(answeredAt, new Date('2026-11-02T02:59:00Z')),
    ).toBe(0);
  });
});

describe('ringingExpiresAt', () => {
  it('stops ringing CALL_RING_SECONDS after the call started', () => {
    const startedAt = new Date('2026-11-02T03:00:00Z');
    expect(ringingExpiresAt(startedAt).getTime() - startedAt.getTime()).toBe(
      CALL_RING_SECONDS * 1000,
    );
  });
});

describe('isMissedCall', () => {
  it('rings the bell for a call given up on or rung out', () => {
    expect(isMissedCall(CallEndReason.CANCELLED)).toBe(true);
    expect(isMissedCall(CallEndReason.NO_ANSWER)).toBe(true);
  });

  it('stays quiet when it was refused or simply finished', () => {
    expect(isMissedCall(CallEndReason.DECLINED)).toBe(false);
    expect(isMissedCall(CallEndReason.HUNG_UP)).toBe(false);
    expect(isMissedCall(CallEndReason.SESSION_ENDED)).toBe(false);
  });
});

describe('callOutcome', () => {
  it('reads an answered call as answered, however it ended', () => {
    expect(callOutcome(true, CallEndReason.HUNG_UP)).toBe(CallOutcome.ANSWERED);
    // Cut off by the end of the consultation: they still talked.
    expect(callOutcome(true, CallEndReason.SESSION_ENDED)).toBe(
      CallOutcome.ANSWERED,
    );
  });

  it('tells a refusal from a call nobody picked up', () => {
    expect(callOutcome(false, CallEndReason.DECLINED)).toBe(
      CallOutcome.DECLINED,
    );
    expect(callOutcome(false, CallEndReason.NO_ANSWER)).toBe(
      CallOutcome.MISSED,
    );
    expect(callOutcome(false, CallEndReason.CANCELLED)).toBe(
      CallOutcome.MISSED,
    );
    expect(callOutcome(false, CallEndReason.SESSION_ENDED)).toBe(
      CallOutcome.MISSED,
    );
  });
});
