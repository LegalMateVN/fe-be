import {
  findServiceViolation,
  findWindowViolation,
  ServiceCheckInput,
} from './lawyer-schedule.rules';

describe('findServiceViolation', () => {
  const rules = {
    slotStepMinutes: 30,
    minServicePrice: 50_000,
    maxServicePrice: 10_000_000,
  };
  const valid: ServiceCheckInput = {
    durationMinutes: 60,
    price: 300_000,
    allowScheduled: true,
    allowInstant: false,
  };

  it('accepts a service inside the platform limits', () => {
    expect(findServiceViolation(valid, rules)).toBeNull();
    expect(
      findServiceViolation(
        { ...valid, price: 50_000, durationMinutes: 30 },
        rules,
      ),
    ).toBeNull();
    expect(
      findServiceViolation({ ...valid, price: 10_000_000 }, rules),
    ).toBeNull();
  });

  it('needs at least one way to book it', () => {
    expect(
      findServiceViolation(
        { ...valid, allowScheduled: false, allowInstant: false },
        rules,
      ),
    ).toBe('notBookable');
    expect(
      findServiceViolation(
        { ...valid, allowScheduled: false, allowInstant: true },
        rules,
      ),
    ).toBeNull();
  });

  it('needs a duration on the slot step', () => {
    expect(findServiceViolation({ ...valid, durationMinutes: 45 }, rules)).toBe(
      'durationStep',
    );
    expect(findServiceViolation({ ...valid, durationMinutes: 0 }, rules)).toBe(
      'durationStep',
    );
    expect(
      findServiceViolation(
        { ...valid, durationMinutes: 45 },
        { ...rules, slotStepMinutes: 15 },
      ),
    ).toBeNull();
  });

  it('needs a price inside the range', () => {
    expect(findServiceViolation({ ...valid, price: 49_999 }, rules)).toBe(
      'priceRange',
    );
    expect(findServiceViolation({ ...valid, price: 10_000_001 }, rules)).toBe(
      'priceRange',
    );
  });
});

describe('findWindowViolation', () => {
  const rules = { slotStepMinutes: 30, scheduleHorizonDays: 14 };
  // 2026-10-20 09:10 in Vietnam (UTC+7).
  const now = new Date('2026-10-20T02:10:00Z');
  const at = (iso: string) => new Date(iso);

  it('accepts a future window on the grid', () => {
    expect(
      findWindowViolation(
        {
          startAt: at('2026-10-21T01:00:00Z'),
          endAt: at('2026-10-21T04:30:00Z'),
        },
        now,
        rules,
      ),
    ).toBeNull();
  });

  it('accepts a window that already started but is still open', () => {
    expect(
      findWindowViolation(
        {
          startAt: at('2026-10-20T01:00:00Z'),
          endAt: at('2026-10-20T05:00:00Z'),
        },
        now,
        rules,
      ),
    ).toBeNull();
  });

  it('rejects an empty or reversed range', () => {
    const start = at('2026-10-21T01:00:00Z');
    expect(
      findWindowViolation({ startAt: start, endAt: start }, now, rules),
    ).toBe('range');
    expect(
      findWindowViolation(
        { startAt: start, endAt: at('2026-10-21T00:30:00Z') },
        now,
        rules,
      ),
    ).toBe('range');
    expect(
      findWindowViolation(
        { startAt: new Date('nope'), endAt: start },
        now,
        rules,
      ),
    ).toBe('range');
  });

  it('rejects times off the slot grid', () => {
    expect(
      findWindowViolation(
        {
          startAt: at('2026-10-21T01:15:00Z'),
          endAt: at('2026-10-21T03:00:00Z'),
        },
        now,
        rules,
      ),
    ).toBe('step');
    expect(
      findWindowViolation(
        {
          startAt: at('2026-10-21T01:00:00Z'),
          endAt: at('2026-10-21T03:00:30Z'),
        },
        now,
        rules,
      ),
    ).toBe('step');
  });

  it('rejects a window that is already over', () => {
    expect(
      findWindowViolation(
        {
          startAt: at('2026-10-20T00:00:00Z'),
          endAt: at('2026-10-20T02:00:00Z'),
        },
        now,
        rules,
      ),
    ).toBe('past');
  });

  it('rejects a window ending past the horizon', () => {
    // now + 14 days = 2026-11-03T02:10Z.
    expect(
      findWindowViolation(
        {
          startAt: at('2026-11-03T01:00:00Z'),
          endAt: at('2026-11-03T02:00:00Z'),
        },
        now,
        rules,
      ),
    ).toBeNull();
    expect(
      findWindowViolation(
        {
          startAt: at('2026-11-03T01:00:00Z'),
          endAt: at('2026-11-03T02:30:00Z'),
        },
        now,
        rules,
      ),
    ).toBe('horizon');
  });
});
