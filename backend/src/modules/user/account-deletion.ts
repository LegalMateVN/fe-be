import { ConfigService } from '@nestjs/config';

// How long a soft-deleted account stays restorable before AccountPurgeService
// anonymizes it. Override with ACCOUNT_DELETION_GRACE_DAYS.
const DEFAULT_GRACE_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

export function getDeletionGraceDays(configService: ConfigService): number {
  const configured = Number(
    configService.get<string>('ACCOUNT_DELETION_GRACE_DAYS'),
  );
  return configured > 0 ? configured : DEFAULT_GRACE_DAYS;
}

export function getPurgeDate(deletedAt: Date, graceDays: number): Date {
  return new Date(deletedAt.getTime() + graceDays * DAY_MS);
}

// Accounts deleted before this moment are due for the purge.
export function getPurgeCutoff(now: Date, graceDays: number): Date {
  return new Date(now.getTime() - graceDays * DAY_MS);
}

// Why an account can't be deleted yet (phase2-data-model.md §7). Money and
// unfinished consultations have to be settled first: a deleted account is
// blocked at once, so its owner could no longer withdraw what is left or
// take part in a session they paid for.
export type DeletionBlocker =
  'walletBalance' | 'pendingWithdrawal' | 'activeConsultation';

export interface DeletionState {
  balance: number;
  pendingBalance: number;
  pendingWithdrawals: number;
  activeConsultations: number;
}

// All of them at once, so the screen can list everything to settle instead
// of revealing one reason per attempt.
export function findDeletionBlockers(state: DeletionState): DeletionBlocker[] {
  const blockers: DeletionBlocker[] = [];
  if (state.balance > 0 || state.pendingBalance > 0) {
    blockers.push('walletBalance');
  }
  if (state.pendingWithdrawals > 0) blockers.push('pendingWithdrawal');
  if (state.activeConsultations > 0) blockers.push('activeConsultation');
  return blockers;
}
