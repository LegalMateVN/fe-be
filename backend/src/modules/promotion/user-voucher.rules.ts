// Pure rules for vouchers in clients' hands (accountant-voucher.md § B4
// step 3, B6, V2), free of DB/Nest dependencies so they're unit-tested
// directly (user-voucher.rules.spec.ts).
import { ConsultationStatus } from '../consultation/enums/consultation.enums';
import { VoucherCampaignStatus } from './enums/promotion.enums';
import { UserVoucherStatus } from './enums/user-voucher.enums';

// The most e-mail addresses one hand-out takes (a typo guard: a bigger
// audience is "all clients" or "registered since").
export const VOUCHER_GRANT_MAX_EMAILS = 500;

// A client "has hired" once a consultation of theirs went ahead or is
// still on its way: the refunded ones (refused, expired, cancelled) don't
// count. Decides first-booking-only campaigns (§ B6) and the "never hired"
// audience; V3 asks the same at hire time.
export const HIRED_CONSULTATION_STATUSES: readonly ConsultationStatus[] = [
  ConsultationStatus.REQUESTED,
  ConsultationStatus.CONFIRMED,
  ConsultationStatus.IN_PROGRESS,
  ConsultationStatus.AWAITING_SUMMARY,
  ConsultationStatus.COMPLETED,
  ConsultationStatus.DISPUTED,
];

// What the client sees: an unused voucher whose campaign is over reads as
// expired at once, before the expiry cron gets to its row.
export function voucherViewStatus(
  status: UserVoucherStatus,
  campaign: { status: VoucherCampaignStatus; endsAt: Date },
  now: Date,
): UserVoucherStatus {
  if (
    status === UserVoucherStatus.AVAILABLE &&
    (campaign.status !== VoucherCampaignStatus.ACTIVE ||
      campaign.endsAt.getTime() <= now.getTime())
  ) {
    return UserVoucherStatus.EXPIRED;
  }
  return status;
}

// The addresses the admin pasted: trimmed, lower-cased, each once, in the
// order given.
export function normalizeEmails(emails: readonly string[]): string[] {
  return [
    ...new Set(
      emails.map((email) => email.trim().toLowerCase()).filter(Boolean),
    ),
  ];
}

// The pasted addresses no client account matched, as the admin typed them.
export function unmatchedEmails(
  wanted: readonly string[],
  found: readonly string[],
): string[] {
  const known = new Set(found.map((email) => email.toLowerCase()));
  return normalizeEmails(wanted).filter((email) => !known.has(email));
}
