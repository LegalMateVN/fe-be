import { validateSync } from 'class-validator';
import { ageInFullYears, IsMinAge } from './is-min-age.decorator';

class Form {
  @IsMinAge(14)
  dateOfBirth: string;
}

const form = (dateOfBirth: string) =>
  Object.assign(new Form(), { dateOfBirth });

describe('IsMinAge', () => {
  // 6 December 2026, 10:00 in Vietnam.
  const now = new Date('2026-12-06T03:00:00Z');

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(now);
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('counts full years to the day', () => {
    expect(ageInFullYears(new Date('2012-12-06'), now)).toBe(14);
    expect(ageInFullYears(new Date('2012-12-07'), now)).toBe(13);
    expect(ageInFullYears(new Date('2012-01-01'), now)).toBe(14);
    expect(ageInFullYears(new Date('2013-01-01'), now)).toBe(13);
  });

  it('turns a year older at midnight Vietnam time, not UTC', () => {
    // 00:30 on 7 December in Vietnam is still 6 December in UTC.
    const justAfterMidnight = new Date('2026-12-06T17:30:00Z');
    expect(ageInFullYears(new Date('2012-12-07'), justAfterMidnight)).toBe(14);
  });

  it('accepts someone who turns 14 today', () => {
    expect(validateSync(form('2012-12-06'))).toHaveLength(0);
  });

  it('rejects someone who turns 14 tomorrow', () => {
    const errors = validateSync(form('2012-12-07'));
    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('isMinAge');
  });

  it('rejects what is not a date', () => {
    expect(validateSync(form('not a date'))).toHaveLength(1);
  });
});
