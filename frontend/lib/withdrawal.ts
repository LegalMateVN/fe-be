import type { TranslationKey } from "@/lib/i18n/translations";
import type {
  PayoutBatchStatus,
  PayoutMethod,
  PayoutResultOutcome,
  PayoutSkipReason,
  WithdrawalStatus,
} from "@/types/withdrawal";

export const WITHDRAWAL_STATUS_LABEL: Record<
  WithdrawalStatus,
  TranslationKey
> = {
  pending: "withdrawal.statusPending",
  processing: "withdrawal.statusProcessing",
  paid: "withdrawal.statusPaid",
  rejected: "withdrawal.statusRejected",
  cancelled: "withdrawal.statusCancelled",
};

export const WITHDRAWAL_STATUS_BADGE: Record<WithdrawalStatus, string> = {
  pending:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300",
  processing:
    "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-300",
  paid: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300",
  rejected: "border-destructive/30 bg-destructive/10 text-destructive",
  cancelled: "border-border bg-muted text-muted-foreground",
};

// Shortcut amounts on the withdrawal form (VND).
export const QUICK_WITHDRAWAL_AMOUNTS = [100_000, 500_000, 1_000_000];

// The banks a user can pick from. `code` is ours (stored on the account and
// mapped to a Napas BIN by the backend's BANK_BINS when PayOS pays one out);
// `vietqr` is the same bank's code in the VietQR directory, which is where
// the logo comes from — the two differ for VietinBank and Agribank, which is
// exactly why both are written down.
//
// Not fetched from an API: the list changes once in a blue moon.
export const BANKS: {
  code: string;
  name: string;
  shortName: string;
  vietqr: string;
}[] = [
  { code: "VCB", name: "Ngân hàng TMCP Ngoại thương Việt Nam", shortName: "Vietcombank", vietqr: "VCB" },
  { code: "TCB", name: "Ngân hàng TMCP Kỹ thương Việt Nam", shortName: "Techcombank", vietqr: "TCB" },
  { code: "MB", name: "Ngân hàng TMCP Quân đội", shortName: "MB Bank", vietqr: "MB" },
  { code: "VPB", name: "Ngân hàng TMCP Việt Nam Thịnh Vượng", shortName: "VPBank", vietqr: "VPB" },
  { code: "ACB", name: "Ngân hàng TMCP Á Châu", shortName: "ACB", vietqr: "ACB" },
  { code: "BIDV", name: "Ngân hàng TMCP Đầu tư và Phát triển Việt Nam", shortName: "BIDV", vietqr: "BIDV" },
  { code: "CTG", name: "Ngân hàng TMCP Công thương Việt Nam", shortName: "VietinBank", vietqr: "ICB" },
  { code: "VARB", name: "Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam", shortName: "Agribank", vietqr: "VBA" },
  { code: "TPB", name: "Ngân hàng TMCP Tiên Phong", shortName: "TPBank", vietqr: "TPB" },
  { code: "STB", name: "Ngân hàng TMCP Sài Gòn Thương Tín", shortName: "Sacombank", vietqr: "STB" },
  { code: "HDB", name: "Ngân hàng TMCP Phát triển TP.HCM", shortName: "HDBank", vietqr: "HDB" },
  { code: "SHB", name: "Ngân hàng TMCP Sài Gòn - Hà Nội", shortName: "SHB", vietqr: "SHB" },
  { code: "VIB", name: "Ngân hàng TMCP Quốc tế Việt Nam", shortName: "VIB", vietqr: "VIB" },
  { code: "MSB", name: "Ngân hàng TMCP Hàng hải Việt Nam", shortName: "MSB", vietqr: "MSB" },
  { code: "OCB", name: "Ngân hàng TMCP Phương Đông", shortName: "OCB", vietqr: "OCB" },
];

// The bank's logo, served by the VietQR directory (cdn.vietqr.io). Hotlinked
// rather than committed: these are 15 third-party marks that change now and
// then, and every place that shows one falls back to a monogram when the
// image cannot be loaded, so nothing breaks offline.
export function bankLogoUrl(bankCode: string): string | null {
  const bank = BANKS.find((item) => item.code === bankCode);
  return bank ? `https://cdn.vietqr.io/img/${bank.vietqr}.png` : null;
}

export function bankLabel(bankCode: string, bankName: string): string {
  return BANKS.find((bank) => bank.code === bankCode)?.shortName ?? bankName;
}

// Banks show only the last digits on a statement; the full number is only
// needed when the owner checks what they typed.
export function maskAccountNumber(accountNumber: string): string {
  return accountNumber.length <= 4
    ? accountNumber
    : `${"•".repeat(Math.min(4, accountNumber.length - 4))}${accountNumber.slice(-4)}`;
}

// ── Payout batches (accountant-voucher.md § A4) ─────────────────────────

// At most this many requests in one "pay all via PayOS" (the backend's
// MAX_PAYOUT_BATCH_SIZE).
export const MAX_PAYOUT_BATCH_SIZE = 30;

export const PAYOUT_METHOD_LABEL: Record<PayoutMethod, TranslationKey> = {
  payos: "payoutBatches.methodPayos",
  manual: "payoutBatches.methodManual",
};

export const PAYOUT_BATCH_STATUS_LABEL: Record<
  PayoutBatchStatus,
  TranslationKey
> = {
  open: "payoutBatches.statusOpen",
  confirmed: "payoutBatches.statusConfirmed",
  cancelled: "payoutBatches.statusCancelled",
};

export const PAYOUT_BATCH_STATUS_BADGE: Record<PayoutBatchStatus, string> = {
  open: WITHDRAWAL_STATUS_BADGE.processing,
  confirmed: WITHDRAWAL_STATUS_BADGE.paid,
  cancelled: WITHDRAWAL_STATUS_BADGE.cancelled,
};

export const PAYOUT_SKIP_REASON_LABEL: Record<
  PayoutSkipReason,
  TranslationKey
> = {
  notFound: "bulkPayout.reasonNotFound",
  notPending: "bulkPayout.reasonNotPending",
  bankUnsupported: "bulkPayout.reasonBankUnsupported",
};

export const PAYOUT_OUTCOME_LABEL: Record<PayoutResultOutcome, TranslationKey> =
  {
    paid: "bulkPayout.outcomePaid",
    processing: "bulkPayout.outcomeProcessing",
    refused: "bulkPayout.outcomeRefused",
    skipped: "bulkPayout.outcomeSkipped",
  };

export const PAYOUT_OUTCOME_BADGE: Record<PayoutResultOutcome, string> = {
  paid: WITHDRAWAL_STATUS_BADGE.paid,
  processing: WITHDRAWAL_STATUS_BADGE.processing,
  refused: WITHDRAWAL_STATUS_BADGE.rejected,
  skipped: WITHDRAWAL_STATUS_BADGE.cancelled,
};
