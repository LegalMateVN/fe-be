import type { TranslationKey } from "@/lib/i18n/translations";
import type { PaymentProvider, TopupStatus } from "@/types/topup";

export const PROVIDER_LABEL: Record<PaymentProvider, TranslationKey> = {
  payos: "topup.providerPayos",
  momo: "topup.providerMomo",
};

export const TOPUP_STATUS_LABEL: Record<TopupStatus, TranslationKey> = {
  pending: "topup.statusPending",
  paid: "topup.statusPaid",
  cancelled: "topup.statusCancelled",
  expired: "topup.statusExpired",
  failed: "topup.statusFailed",
};

export const TOPUP_STATUS_BADGE: Record<TopupStatus, string> = {
  pending:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300",
  paid: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300",
  cancelled: "border-border bg-muted text-muted-foreground",
  expired: "border-border bg-muted text-muted-foreground",
  failed:
    "border-destructive/30 bg-destructive/10 text-destructive",
};

// Shortcut amounts on the top-up form (VND).
export const QUICK_AMOUNTS = [50_000, 100_000, 200_000, 500_000, 1_000_000];
