import { ConfigService } from '@nestjs/config';
import {
  getDeletionGraceDays,
  getPurgeCutoff,
  getPurgeDate,
} from './account-deletion';

const configWith = (value?: string) =>
  ({ get: () => value }) as unknown as ConfigService;

describe('getDeletionGraceDays', () => {
  it('defaults to 14 days', () => {
    expect(getDeletionGraceDays(configWith(undefined))).toBe(14);
  });

  it('uses ACCOUNT_DELETION_GRACE_DAYS when set', () => {
    expect(getDeletionGraceDays(configWith('30'))).toBe(30);
  });

  it.each(['0', '-3', 'abc', ''])('ignores an invalid value %p', (value) => {
    expect(getDeletionGraceDays(configWith(value))).toBe(14);
  });
});

describe('purge dates', () => {
  const deletedAt = new Date('2026-10-01T08:00:00Z');

  it('purges an account the grace period after it was deleted', () => {
    expect(getPurgeDate(deletedAt, 14)).toEqual(
      new Date('2026-10-15T08:00:00Z'),
    );
  });

  it('makes an account due exactly when its purge date has passed', () => {
    const justBefore = new Date('2026-10-15T07:59:59Z');
    const justAfter = new Date('2026-10-15T08:00:01Z');
    expect(getPurgeCutoff(justBefore, 14) > deletedAt).toBe(false);
    expect(getPurgeCutoff(justAfter, 14) > deletedAt).toBe(true);
  });
});
