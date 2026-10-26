import {
  findWithdrawalAmountViolation,
  remainingDailyAllowance,
  vietnamDayRange,
} from './withdrawal.rules';

describe('vietnamDayRange', () => {
  it('covers the Vietnam calendar day the moment falls in', () => {
    // 2026-10-20 09:10 in Vietnam (UTC+7).
    const { start, end } = vietnamDayRange(new Date('2026-10-20T02:10:00Z'));
    expect(start.toISOString()).toBe('2026-10-19T17:00:00.000Z');
    expect(end.toISOString()).toBe('2026-10-20T17:00:00.000Z');
  });

  it('puts late UTC evening on the next Vietnam day', () => {
    // 2026-10-20 18:30Z is already 2026-10-21 01:30 in Vietnam.
    const { start, end } = vietnamDayRange(new Date('2026-10-20T18:30:00Z'));
    expect(start.toISOString()).toBe('2026-10-20T17:00:00.000Z');
    expect(end.toISOString()).toBe('2026-10-21T17:00:00.000Z');
  });

  it('keeps the day exactly 24 hours long before 1970 too', () => {
    const { start, end } = vietnamDayRange(new Date('1969-12-31T12:00:00Z'));
    expect(end.getTime() - start.getTime()).toBe(86_400_000);
    expect(start.toISOString()).toBe('1969-12-30T17:00:00.000Z');
  });
});

describe('findWithdrawalAmountViolation', () => {
  const limits = { minWithdrawalAmount: 50_000, dailyWithdrawalLimit: 500_000 };

  it('accepts an amount within both limits', () => {
    expect(findWithdrawalAmountViolation(50_000, 0, limits)).toBeNull();
    expect(findWithdrawalAmountViolation(200_000, 300_000, limits)).toBeNull();
  });

  it('refuses an amount below the minimum', () => {
    expect(findWithdrawalAmountViolation(49_999, 0, limits)).toBe('min');
  });

  it('counts what was already requested today against the daily limit', () => {
    expect(findWithdrawalAmountViolation(200_001, 300_000, limits)).toBe(
      'dailyLimit',
    );
    // Rejected and cancelled requests freed their money, so the caller
    // leaves them out of requestedToday and the owner may ask again.
    expect(findWithdrawalAmountViolation(200_001, 0, limits)).toBeNull();
  });

  it('refuses an amount that is not whole money', () => {
    expect(findWithdrawalAmountViolation(0, 0, limits)).toBe('invalid');
    expect(findWithdrawalAmountViolation(-100_000, 0, limits)).toBe('invalid');
    expect(findWithdrawalAmountViolation(100_000.5, 0, limits)).toBe('invalid');
    expect(findWithdrawalAmountViolation(Number.MAX_VALUE, 0, limits)).toBe(
      'invalid',
    );
  });
});

describe('remainingDailyAllowance', () => {
  const limits = { minWithdrawalAmount: 50_000, dailyWithdrawalLimit: 500_000 };

  it('reports what is left for today', () => {
    expect(remainingDailyAllowance(0, limits)).toBe(500_000);
    expect(remainingDailyAllowance(120_000, limits)).toBe(380_000);
  });

  it('never goes negative when the limit was lowered afterwards', () => {
    expect(remainingDailyAllowance(900_000, limits)).toBe(0);
  });
});
