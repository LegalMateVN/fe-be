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
