import {
  RebookLawyerState,
  bookingEnd,
  findBookingTimeViolation,
  instantRespondBy,
  isRebookable,
  rebookOffer,
  scheduledRespondBy,
  splitPrice,
} from './consultation-booking.rules';
import {
  ConsultationMode,
  ConsultationStatus,
} from './enums/consultation.enums';

describe('findBookingTimeViolation', () => {
  const rules = { slotStepMinutes: 30, scheduleHorizonDays: 14 };
  // 2026-10-20 09:10 in Vietnam (UTC+7).
  const now = new Date('2026-10-20T02:10:00Z');
  const range = (startIso: string, minutes = 60) => {
    const startAt = new Date(startIso);
    return { startAt, endAt: bookingEnd(startAt, minutes) };
  };

  it('accepts a future start on the grid', () => {
    expect(
      findBookingTimeViolation(range('2026-10-20T02:30:00Z'), now, rules),
    ).toBeNull();
    expect(
      findBookingTimeViolation(range('2026-10-21T03:00:00Z', 90), now, rules),
    ).toBeNull();
  });

  it('needs a start on the slot grid', () => {
    expect(
      findBookingTimeViolation(range('2026-10-21T03:15:00Z'), now, rules),
    ).toBe('step');
    expect(
      findBookingTimeViolation(range('2026-10-21T03:15:00Z'), now, {
        ...rules,
        slotStepMinutes: 15,
      }),
    ).toBeNull();
    expect(
      findBookingTimeViolation(
        { startAt: new Date('nope'), endAt: new Date('nope') },
        now,
        rules,
      ),
    ).toBe('step');
  });

  it('refuses a start that is not in the future', () => {
    expect(
      findBookingTimeViolation(range('2026-10-20T02:00:00Z'), now, rules),
    ).toBe('past');
    const onTheDot = new Date('2026-10-20T02:30:00Z');
    expect(
      findBookingTimeViolation(range('2026-10-20T02:30:00Z'), onTheDot, rules),
    ).toBe('past');
  });

  it('needs the end within the horizon', () => {
    // now + 14 days = 2026-11-03T02:10Z.
    expect(
      findBookingTimeViolation(range('2026-11-03T01:00:00Z'), now, rules),
    ).toBeNull();
    expect(
      findBookingTimeViolation(range('2026-11-03T01:30:00Z'), now, rules),
    ).toBe('horizon');
  });
});

describe('splitPrice', () => {
  it('takes the fee and gives the lawyer the rest', () => {
    expect(splitPrice(500_000, 10)).toEqual({
      platformFee: 50_000,
      lawyerEarning: 450_000,
    });
    expect(splitPrice(300_000, 0)).toEqual({
      platformFee: 0,
      lawyerEarning: 300_000,
    });
  });

  it('rounds the fee to whole VND and keeps the sum equal to the price', () => {
    for (const [price, percent] of [
      [333_333, 12.5],
      [99_999, 7.25],
      [150_005, 10],
      [1_000_000_000, 99.99],
    ]) {
      const { platformFee, lawyerEarning } = splitPrice(price, percent);
      expect(Number.isInteger(platformFee)).toBe(true);
      expect(platformFee + lawyerEarning).toBe(price);
      expect(
        Math.abs(platformFee - (price * percent) / 100),
      ).toBeLessThanOrEqual(0.5);
    }
  });

  it('rounds half up on exact halves', () => {
    // 15 * 10% = 1.5
    expect(splitPrice(15, 10).platformFee).toBe(2);
    // 333_333 * 12.5% = 41_666.625
    expect(splitPrice(333_333, 12.5).platformFee).toBe(41_667);
  });
});

describe('scheduledRespondBy', () => {
  const now = new Date('2026-10-20T02:10:00Z');

  it('gives the lawyer requestResponseHours', () => {
    expect(
      scheduledRespondBy(now, new Date('2026-10-23T02:00:00Z'), 24),
    ).toEqual(new Date('2026-10-21T02:10:00Z'));
  });

  it('ends at the start when that comes first', () => {
    const startAt = new Date('2026-10-20T05:00:00Z');
    expect(scheduledRespondBy(now, startAt, 24)).toEqual(startAt);
  });
});

describe('instantRespondBy', () => {
  it('rings for instantResponseSeconds from the request', () => {
    expect(instantRespondBy(new Date('2026-10-28T03:00:00Z'), 120)).toEqual(
      new Date('2026-10-28T03:02:00Z'),
    );
  });
});

describe('isRebookable', () => {
  it('offers booking again once the consultation is over', () => {
    expect(isRebookable(ConsultationStatus.COMPLETED)).toBe(true);
    expect(isRebookable(ConsultationStatus.CANCELLED)).toBe(true);
    expect(isRebookable(ConsultationStatus.REJECTED)).toBe(true);
    expect(isRebookable(ConsultationStatus.EXPIRED)).toBe(true);
  });

  it('stays quiet while the room is still the place to write', () => {
    expect(isRebookable(ConsultationStatus.REQUESTED)).toBe(false);
    expect(isRebookable(ConsultationStatus.CONFIRMED)).toBe(false);
    expect(isRebookable(ConsultationStatus.IN_PROGRESS)).toBe(false);
  });

  it('stays quiet on a disputed one, which is settled with an admin first', () => {
    expect(isRebookable(ConsultationStatus.DISPUTED)).toBe(false);
  });
});

describe('rebookOffer', () => {
  const PREVIOUS_SERVICE = 7;
  const open: RebookLawyerState = {
    isApproved: true,
    isAcceptingRequests: true,
    isAccountOpen: true,
    activeServices: [
      { id: 4, allowsInstant: true },
      { id: PREVIOUS_SERVICE, allowsInstant: true },
    ],
    isAvailableNow: false,
  };
  const scheduled = {
    serviceId: PREVIOUS_SERVICE,
    mode: ConsultationMode.SCHEDULED,
  };
  const instant = {
    serviceId: PREVIOUS_SERVICE,
    mode: ConsultationMode.INSTANT,
  };

  it('opens the panel on the package the consultation used', () => {
    expect(rebookOffer(scheduled, open)).toEqual({
      serviceId: PREVIOUS_SERVICE,
      mode: ConsultationMode.SCHEDULED,
      blockedReason: null,
    });
  });

  it('opens the instant half when another instant request would be taken now', () => {
    expect(rebookOffer(instant, { ...open, isAvailableNow: true })).toEqual({
      serviceId: PREVIOUS_SERVICE,
      mode: ConsultationMode.INSTANT,
      blockedReason: null,
    });
  });

  it('falls back to scheduling when the lawyer is not reachable right now', () => {
    expect(rebookOffer(instant, open).mode).toBe(ConsultationMode.SCHEDULED);
  });

  it('falls back to scheduling when the package no longer takes instant requests', () => {
    const noInstant = {
      ...open,
      isAvailableNow: true,
      activeServices: [{ id: PREVIOUS_SERVICE, allowsInstant: false }],
    };
    expect(rebookOffer(instant, noInstant).mode).toBe(
      ConsultationMode.SCHEDULED,
    );
  });

  it('keeps a booked consultation on scheduling even when the lawyer is free now', () => {
    expect(rebookOffer(scheduled, { ...open, isAvailableNow: true }).mode).toBe(
      ConsultationMode.SCHEDULED,
    );
  });

  it('leaves the package to the panel when that one is retired', () => {
    const retired = {
      ...open,
      activeServices: [{ id: 4, allowsInstant: true }],
    };
    expect(rebookOffer(scheduled, retired)).toEqual({
      serviceId: null,
      mode: ConsultationMode.SCHEDULED,
      blockedReason: null,
    });
  });

  it('refuses a lawyer who cannot be hired: unapproved, locked or closed', () => {
    const refused = {
      serviceId: null,
      mode: ConsultationMode.SCHEDULED,
      blockedReason: 'lawyer_unavailable',
    };
    expect(rebookOffer(scheduled, { ...open, isApproved: false })).toEqual(
      refused,
    );
    expect(rebookOffer(scheduled, { ...open, isAccountOpen: false })).toEqual(
      refused,
    );
    expect(
      rebookOffer(scheduled, { ...open, isAcceptingRequests: false }),
    ).toEqual(refused);
  });

  it('refuses a lawyer with no package left, before looking at the old one', () => {
    expect(rebookOffer(scheduled, { ...open, activeServices: [] })).toEqual({
      serviceId: null,
      mode: ConsultationMode.SCHEDULED,
      blockedReason: 'no_service',
    });
  });
});
