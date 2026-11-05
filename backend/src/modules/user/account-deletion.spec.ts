import { ConfigService } from '@nestjs/config';
import {
  findDeletionBlockers,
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

describe('findDeletionBlockers', () => {
  const settled = {
    balance: 0,
    pendingBalance: 0,
    pendingWithdrawals: 0,
    activeConsultations: 0,
  };

  it('lets a settled account go', () => {
    expect(findDeletionBlockers(settled)).toEqual([]);
  });

  it('keeps money from being stranded in a blocked account', () => {
    expect(findDeletionBlockers({ ...settled, balance: 50_000 })).toEqual([
      'walletBalance',
    ]);
    // A lawyer's earning still inside the dispute window counts too.
    expect(findDeletionBlockers({ ...settled, pendingBalance: 1 })).toEqual([
      'walletBalance',
    ]);
  });

  it('waits for a withdrawal an admin has not handled yet', () => {
    expect(findDeletionBlockers({ ...settled, pendingWithdrawals: 1 })).toEqual(
      ['pendingWithdrawal'],
    );
  });

  it('waits for consultations that can still move money', () => {
    expect(
      findDeletionBlockers({ ...settled, activeConsultations: 2 }),
    ).toEqual(['activeConsultation']);
  });

  it('reports every reason at once so the screen can list them', () => {
    expect(
      findDeletionBlockers({
        balance: 10_000,
        pendingBalance: 0,
        pendingWithdrawals: 1,
        activeConsultations: 1,
      }),
    ).toEqual(['walletBalance', 'pendingWithdrawal', 'activeConsultation']);
  });
});
