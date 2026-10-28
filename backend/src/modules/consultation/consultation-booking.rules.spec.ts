import {
  bookingEnd,
  findBookingTimeViolation,
  instantRespondBy,
  scheduledRespondBy,
  splitPrice,
} from './consultation-booking.rules';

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
