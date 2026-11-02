import type { TranslationKey } from "@/lib/i18n/translations";
import type { WithdrawalStatus } from "@/types/withdrawal";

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

// The banks a user can pick from. Codes are the VietQR short names (the same
// ones PayOS uses), so a payout reference can be matched up with the bank.
// Not fetched from an API: it changes once in a blue moon and the admin
// transfers by hand anyway.
export const BANKS: { code: string; name: string; shortName: string }[] = [
  { code: "VCB", name: "Ngân hàng TMCP Ngoại thương Việt Nam", shortName: "Vietcombank" },
  { code: "TCB", name: "Ngân hàng TMCP Kỹ thương Việt Nam", shortName: "Techcombank" },
  { code: "MB", name: "Ngân hàng TMCP Quân đội", shortName: "MB Bank" },
  { code: "VPB", name: "Ngân hàng TMCP Việt Nam Thịnh Vượng", shortName: "VPBank" },
  { code: "ACB", name: "Ngân hàng TMCP Á Châu", shortName: "ACB" },
  { code: "BIDV", name: "Ngân hàng TMCP Đầu tư và Phát triển Việt Nam", shortName: "BIDV" },
  { code: "CTG", name: "Ngân hàng TMCP Công thương Việt Nam", shortName: "VietinBank" },
  { code: "VARB", name: "Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam", shortName: "Agribank" },
  { code: "TPB", name: "Ngân hàng TMCP Tiên Phong", shortName: "TPBank" },
  { code: "STB", name: "Ngân hàng TMCP Sài Gòn Thương Tín", shortName: "Sacombank" },
  { code: "HDB", name: "Ngân hàng TMCP Phát triển TP.HCM", shortName: "HDBank" },
  { code: "SHB", name: "Ngân hàng TMCP Sài Gòn - Hà Nội", shortName: "SHB" },
  { code: "VIB", name: "Ngân hàng TMCP Quốc tế Việt Nam", shortName: "VIB" },
  { code: "MSB", name: "Ngân hàng TMCP Hàng hải Việt Nam", shortName: "MSB" },
  { code: "OCB", name: "Ngân hàng TMCP Phương Đông", shortName: "OCB" },
];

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
