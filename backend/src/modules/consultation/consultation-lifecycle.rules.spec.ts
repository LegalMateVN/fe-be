import {
  canAdminReadTranscript,
  canRespond,
  canSubmitSummary,
  cancelDeadline,
  findCancelViolation,
  instantEnd,
  isAwaitingOutcome,
  absenceReminderAt,
  canCancelForAbsence,
  isRoomOpen,
  noShowCancelFrom,
  roomClosesAt,
  roomOpenEndAfter,
  settleAtFor,
  windowWithdrawal,
} from './consultation-lifecycle.rules';
import {
  ConsultationMode,
  ConsultationStatus,
} from './enums/consultation.enums';

const { SCHEDULED, INSTANT } = ConsultationMode;
const {
  REQUESTED,
  CONFIRMED,
  IN_PROGRESS,
  AWAITING_SUMMARY,
  COMPLETED,
  CANCELLED,
} = ConsultationStatus;

describe('findCancelViolation', () => {
  const startAt = new Date('2026-10-28T03:00:00Z');
  const scheduled = (status: ConsultationStatus) => ({
    mode: SCHEDULED,
    status,
    startAt,
  });
  // 30 minutes before the start is the last moment.
  const before = (minutes: number) =>
    new Date(startAt.getTime() - minutes * 60_000);

  it('lets the client cancel a request or an accepted booking', () => {
    expect(
      findCancelViolation(scheduled(REQUESTED), 'client', before(60), 30),
    ).toBeNull();
    expect(
      findCancelViolation(scheduled(CONFIRMED), 'client', before(30), 30),
    ).toBeNull();
  });

  it('lets the lawyer cancel only an accepted booking', () => {
    expect(
      findCancelViolation(scheduled(CONFIRMED), 'lawyer', before(60), 30),
    ).toBeNull();
    expect(
      findCancelViolation(scheduled(REQUESTED), 'lawyer', before(60), 30),
    ).toBe('status');
  });

  it('refuses once the cut-off has passed', () => {
    expect(
      findCancelViolation(scheduled(CONFIRMED), 'client', before(29), 30),
    ).toBe('cutoff');
    expect(
      findCancelViolation(scheduled(CONFIRMED), 'lawyer', before(0), 30),
    ).toBe('cutoff');
  });

  it('refuses consultations that started or ended', () => {
    for (const status of [IN_PROGRESS, COMPLETED, CANCELLED]) {
      expect(
        findCancelViolation(scheduled(status), 'client', before(600), 30),
      ).toBe('status');
    }
  });

  it('lets an instant request be withdrawn only before it is accepted', () => {
    const instant = (status: ConsultationStatus) => ({
      mode: INSTANT,
      status,
      startAt,
    });
    expect(
      findCancelViolation(instant(REQUESTED), 'client', startAt, 30),
    ).toBeNull();
    expect(
      findCancelViolation(instant(IN_PROGRESS), 'client', before(60), 30),
    ).toBe('status');
    expect(
      findCancelViolation(instant(REQUESTED), 'lawyer', before(60), 30),
    ).toBe('status');
  });
});

describe('cancelDeadline', () => {
  it('is the cut-off before a scheduled start, none for instant', () => {
    const startAt = new Date('2026-10-28T03:00:00Z');
    expect(cancelDeadline({ mode: SCHEDULED, startAt }, 30)).toEqual(
      new Date('2026-10-28T02:30:00Z'),
    );
    expect(cancelDeadline({ mode: INSTANT, startAt }, 30)).toBeNull();
  });
});

describe('canRespond', () => {
  const respondBy = new Date('2026-10-28T03:00:00Z');

  it('is open for a request until respondBy', () => {
    expect(
      canRespond(
        { status: REQUESTED, respondBy },
        new Date('2026-10-28T02:59:59Z'),
      ),
    ).toBe(true);
    expect(canRespond({ status: REQUESTED, respondBy }, respondBy)).toBe(false);
    expect(
      canRespond(
        { status: CONFIRMED, respondBy },
        new Date('2026-10-28T01:00:00Z'),
      ),
    ).toBe(false);
  });
});

describe('windowWithdrawal', () => {
  const startAt = new Date('2026-10-28T03:00:00Z');
  const respondBy = new Date('2026-10-27T03:00:00Z');
  const booking = (status: ConsultationStatus) => ({
    mode: SCHEDULED,
    status,
    startAt,
    respondBy,
  });
  const before = (minutes: number) =>
    new Date(startAt.getTime() - minutes * 60_000);

  it('rejects a request the lawyer can still answer', () => {
    expect(
      windowWithdrawal(
        booking(REQUESTED),
        new Date(respondBy.getTime() - 1),
        30,
      ),
    ).toBe('reject');
  });

  it('cancels an accepted booking before the cut-off', () => {
    expect(windowWithdrawal(booking(CONFIRMED), before(30), 30)).toBe('cancel');
  });

  it('keeps the window for what the lawyer could not take back alone', () => {
    // A request past respondBy is the cron's to expire.
    expect(windowWithdrawal(booking(REQUESTED), respondBy, 30)).toBeNull();
    expect(windowWithdrawal(booking(CONFIRMED), before(29), 30)).toBeNull();
    expect(windowWithdrawal(booking(IN_PROGRESS), before(-5), 30)).toBeNull();
  });
});

describe('canSubmitSummary', () => {
  it('needs the consultation to be in progress', () => {
    expect(canSubmitSummary({ status: IN_PROGRESS })).toBe(true);
    // Its room closed while the outcome was still to come.
    expect(canSubmitSummary({ status: AWAITING_SUMMARY })).toBe(true);
    expect(canSubmitSummary({ status: CONFIRMED })).toBe(false);
    expect(canSubmitSummary({ status: COMPLETED })).toBe(false);
  });
});

describe('an absent lawyer', () => {
  const startAt = new Date('2026-10-28T03:00:00Z');
  const at = (minutes: number) =>
    new Date(startAt.getTime() + minutes * 60_000);
  const running = { status: IN_PROGRESS, startAt };

  it('is reminded five minutes before the client may cancel', () => {
    expect(noShowCancelFrom(startAt, 10)).toEqual(at(10));
    expect(absenceReminderAt(startAt, 10)).toEqual(at(5));
    // A short wait: reminded at the start rather than before it.
    expect(absenceReminderAt(startAt, 3)).toEqual(startAt);
  });

  it('can be cancelled by the client once the wait is over', () => {
    expect(canCancelForAbsence(running, false, at(9), 10)).toBe(false);
    expect(canCancelForAbsence(running, false, at(10), 10)).toBe(true);
  });

  it('cannot be once the lawyer turned up, or outside the session', () => {
    expect(canCancelForAbsence(running, true, at(30), 10)).toBe(false);
    expect(
      canCancelForAbsence({ status: COMPLETED, startAt }, false, at(30), 10),
    ).toBe(false);
    expect(
      canCancelForAbsence({ status: CONFIRMED, startAt }, false, at(30), 10),
    ).toBe(false);
  });
});

describe('isRoomOpen', () => {
  const endAt = new Date('2026-10-28T04:00:00Z');
  const at = (minutes: number) => new Date(endAt.getTime() + minutes * 60_000);

  it('closes the room the grace minutes after the end', () => {
    expect(roomClosesAt(endAt, 5)).toEqual(at(5));
    expect(isRoomOpen({ status: IN_PROGRESS, endAt }, at(-1), 5)).toBe(true);
    // The grace: still open after the end time.
    expect(isRoomOpen({ status: IN_PROGRESS, endAt }, at(4), 5)).toBe(true);
    expect(isRoomOpen({ status: IN_PROGRESS, endAt }, at(5), 5)).toBe(false);
    // No grace: it closes at the end itself.
    expect(isRoomOpen({ status: IN_PROGRESS, endAt }, endAt, 0)).toBe(false);
  });

  it('is only ever open while the consultation runs', () => {
    expect(isRoomOpen({ status: CONFIRMED, endAt }, at(-30), 5)).toBe(false);
    expect(isRoomOpen({ status: COMPLETED, endAt }, at(-30), 5)).toBe(false);
  });

  it('gives the SQL bound the same answer', () => {
    // endAt > roomOpenEndAfter(now) ⇔ now < roomClosesAt(endAt).
    expect(endAt > roomOpenEndAfter(at(4), 5)).toBe(true);
    expect(endAt > roomOpenEndAfter(at(5), 5)).toBe(false);
  });
});

describe('isAwaitingOutcome', () => {
  const endAt = new Date('2026-10-28T04:00:00Z');
  const after = new Date('2026-10-28T04:00:01Z');

  it('is a consultation still in progress after its time is up', () => {
    expect(isAwaitingOutcome({ status: IN_PROGRESS, endAt }, after)).toBe(true);
    expect(isAwaitingOutcome({ status: AWAITING_SUMMARY, endAt }, after)).toBe(
      true,
    );
    // Not yet: the lawyer still has until the end.
    expect(isAwaitingOutcome({ status: IN_PROGRESS, endAt }, endAt)).toBe(
      false,
    );
  });

  it('is never one that has an outcome or did not happen', () => {
    for (const status of [COMPLETED, CANCELLED, CONFIRMED]) {
      expect(isAwaitingOutcome({ status, endAt }, after)).toBe(false);
    }
  });
});

describe('canAdminReadTranscript', () => {
  const endAt = new Date('2026-10-28T04:00:00Z');
  const after = new Date('2026-10-28T05:00:00Z');
  const read = (status: ConsultationStatus, hasReports = false) =>
    canAdminReadTranscript({ status, endAt }, hasReports, after);

  it('opens the messages that a decision rests on', () => {
    expect(read(IN_PROGRESS)).toBe(true);
    expect(read(ConsultationStatus.DISPUTED)).toBe(true);
    expect(read(COMPLETED, true)).toBe(true);
  });

  it('keeps every other conversation private', () => {
    expect(read(COMPLETED)).toBe(false);
    expect(read(CANCELLED)).toBe(false);
    // Still running: nothing to decide yet.
    expect(
      canAdminReadTranscript(
        { status: IN_PROGRESS, endAt },
        false,
        new Date('2026-10-28T03:30:00Z'),
      ),
    ).toBe(false);
  });
});

describe('instantEnd', () => {
  it("keeps the service's duration, counted from the acceptance", () => {
    const requested = {
      startAt: new Date('2026-10-28T03:00:00Z'),
      endAt: new Date('2026-10-28T04:00:00Z'),
    };
    expect(instantEnd(requested, new Date('2026-10-28T03:01:30Z'))).toEqual(
      new Date('2026-10-28T04:01:30Z'),
    );
  });
});

describe('settleAtFor', () => {
  it('adds the hold to the completion time', () => {
    expect(settleAtFor(new Date('2026-10-28T03:00:00Z'), 72)).toEqual(
      new Date('2026-10-31T03:00:00Z'),
    );
  });
});
