// Pure rules for vouchers in clients' hands (accountant-voucher.md § B4
// step 3, B6, V2), free of DB/Nest dependencies so they're unit-tested
// directly (user-voucher.rules.spec.ts).
import {
  ConsultationMode,
  ConsultationStatus,
} from '../consultation/enums/consultation.enums';
import {
  VoucherAppliesTo,
  VoucherCampaignStatus,
} from './enums/promotion.enums';
import { UserVoucherStatus } from './enums/user-voucher.enums';
import { computeVoucherDiscount, VoucherTerms } from './voucher.rules';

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

// Why a voucher the client holds can't be spent on this hire (V3, § B4
// step 4, B6), checked in this order:
// - over: its campaign ended, ran out of time, or used up its quota or budget;
// - notStarted: approved, but its period hasn't begun;
// - mode: the campaign is for scheduled bookings only, or instant only;
// - firstBookingOnly: the client has hired before;
// - minPrice: the service is too cheap for it (nothing to take off).
export type VoucherUnusableReason =
  'over' | 'notStarted' | 'mode' | 'firstBookingOnly' | 'minPrice';

export interface VoucherCheckoutCampaign extends VoucherTerms {
  status: VoucherCampaignStatus;
  appliesTo: VoucherAppliesTo;
  firstBookingOnly: boolean;
  startsAt: Date;
  endsAt: Date;
  quota: number;
  budget: number;
  usedCount: number;
  spentAmount: number;
}

export interface VoucherHire {
  mode: ConsultationMode;
  price: number;
  // The platform's fee on this hire, after any fee promotion (L1): the
  // discount is capped at it unless the campaign says otherwise.
  platformFee: number;
  hasHired: boolean;
  now: Date;
}

export type VoucherCheckout =
  | { usable: true; discountAmount: number }
  | { usable: false; reason: VoucherUnusableReason };

// What an available voucher would take off this hire, or why it can't be
// used. The backend works it out again when the client hires and never
// takes the client's number.
export function voucherCheckout(
  campaign: VoucherCheckoutCampaign,
  hire: VoucherHire,
): VoucherCheckout {
  const now = hire.now.getTime();
  if (
    campaign.status !== VoucherCampaignStatus.ACTIVE ||
    campaign.endsAt.getTime() <= now
  ) {
    return { usable: false, reason: 'over' };
  }
  if (campaign.startsAt.getTime() > now) {
    return { usable: false, reason: 'notStarted' };
  }
  if (!appliesToMode(campaign.appliesTo, hire.mode)) {
    return { usable: false, reason: 'mode' };
  }
  if (campaign.firstBookingOnly && hire.hasHired) {
    return { usable: false, reason: 'firstBookingOnly' };
  }
  const discountAmount = computeVoucherDiscount(
    campaign,
    hire.price,
    hire.platformFee,
  );
  if (discountAmount <= 0) return { usable: false, reason: 'minPrice' };
  // Out of uses or budget before the cron ends it: what consumeBudget
  // would refuse, so the voucher is not offered as the best deal.
  if (
    campaign.usedCount >= campaign.quota ||
    campaign.spentAmount + discountAmount > campaign.budget
  ) {
    return { usable: false, reason: 'over' };
  }
  return { usable: true, discountAmount };
}

function appliesToMode(
  appliesTo: VoucherAppliesTo,
  mode: ConsultationMode,
): boolean {
  switch (appliesTo) {
    case VoucherAppliesTo.ALL:
      return true;
    case VoucherAppliesTo.SCHEDULED:
      return mode === ConsultationMode.SCHEDULED;
    case VoucherAppliesTo.INSTANT:
      return mode === ConsultationMode.INSTANT;
  }
}
