import { ConfigService } from '@nestjs/config';

// How long a consultation's messages are kept (phase2-data-model.md §7).
// Three years is the limitation period for taking a contract dispute to
// court (Bộ luật Dân sự 2015, Điều 429), which is the longest stretch in
// which either side could still need the record of what was advised.
// Keeping it longer would go against "store only as long as the purpose
// needs" (Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15, in force 01/01/2026);
// keeping it shorter could destroy the evidence while a case is still
// possible.
//
// Override with MESSAGE_RETENTION_DAYS. 0 or unset means the default; a
// negative or non-numeric value is ignored rather than switching the
// clean-up off by accident.
const DEFAULT_RETENTION_DAYS = 1095;
const DAY_MS = 24 * 60 * 60 * 1000;

export function getMessageRetentionDays(configService: ConfigService): number {
  const configured = Number(
    configService.get<string>('MESSAGE_RETENTION_DAYS'),
  );
  return Number.isInteger(configured) && configured > 0
    ? configured
    : DEFAULT_RETENTION_DAYS;
}

// Messages written before this moment are past their retention.
export function getRetentionCutoff(now: Date, retentionDays: number): Date {
  return new Date(now.getTime() - retentionDays * DAY_MS);
}
