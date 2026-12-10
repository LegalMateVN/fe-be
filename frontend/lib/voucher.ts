import type { TranslationKey } from "@/lib/i18n/translations";
import { WITHDRAWAL_STATUS_BADGE } from "@/lib/withdrawal";
import type {
  UserVoucherSource,
  UserVoucherStatus,
  VoucherAudience,
} from "@/types/voucher";

// Vouchers in clients' hands (accountant-voucher.md § B4 step 3, V2).

// The client's tabs, in order.
export const VOUCHER_TABS: { status: UserVoucherStatus; label: TranslationKey }[] = [
  { status: "available", label: "voucherWallet.tabAvailable" },
  { status: "used", label: "voucherWallet.tabUsed" },
  { status: "expired", label: "voucherWallet.tabExpired" },
];

export const VOUCHER_EMPTY: Record<UserVoucherStatus, TranslationKey> = {
  available: "voucherWallet.emptyAvailable",
  used: "voucherWallet.emptyUsed",
  expired: "voucherWallet.emptyExpired",
};

export const HOLDER_STATUS_LABEL: Record<UserVoucherStatus, TranslationKey> = {
  available: "vouchers.holderAvailable",
  used: "vouchers.holderUsed",
  expired: "vouchers.holderExpired",
};

export const HOLDER_STATUS_BADGE: Record<UserVoucherStatus, string> = {
  available: WITHDRAWAL_STATUS_BADGE.paid,
  used: WITHDRAWAL_STATUS_BADGE.processing,
  expired: WITHDRAWAL_STATUS_BADGE.cancelled,
};

export const HOLDER_SOURCE_LABEL: Record<UserVoucherSource, TranslationKey> = {
  code: "vouchers.sourceCode",
  granted: "vouchers.sourceGranted",
};

export const AUDIENCE_LABEL: Record<VoucherAudience, TranslationKey> = {
  all: "vouchers.audienceAll",
  registered_since: "vouchers.audienceRegisteredSince",
  never_hired: "vouchers.audienceNeverHired",
  emails: "vouchers.audienceEmails",
};

// Mirrors VOUCHER_GRANT_MAX_EMAILS in user-voucher.rules.ts.
export const VOUCHER_GRANT_MAX_EMAILS = 500;

// What the admin pasted, one address per line or separated by commas,
// semicolons or spaces; each once.
export function parseEmailList(text: string): string[] {
  return [
    ...new Set(
      text
        .split(/[\s,;]+/)
        .map((email) => email.trim())
        .filter(Boolean),
    ),
  ];
}
