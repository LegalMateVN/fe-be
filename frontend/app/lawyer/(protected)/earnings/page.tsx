"use client";

import { AlertCircle, Clock, Loader2, PiggyBank, Receipt, Wallet } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { Pagination } from "@/components/ui/pagination";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { feeLabel, hasNewLawyerFee } from "@/lib/new-lawyer-fee";
import { cn } from "@/lib/utils";
import * as earningsService from "@/services/earnings.service";
import type { SettlementStatus } from "@/types/consultation";
import type { EarningsRow, EarningsSummary } from "@/types/earnings";

// The tabs filter by where the money sits, which is the question the page
// answers: what can I withdraw, what is still waiting, what is not mine
// yet. "All" keeps the same three together, newest first.
const TABS: { value: SettlementStatus | "all"; label: TranslationKey }[] = [
  { value: "all", label: "lawyerEarnings.tabAll" },
  { value: "settled", label: "lawyerEarnings.tabSettled" },
  { value: "released", label: "lawyerEarnings.tabReleased" },
  { value: "held", label: "lawyerEarnings.tabHeld" },
  { value: "partially_refunded", label: "lawyerEarnings.tabDisputed" },
];

const SETTLEMENT_LABEL: Record<SettlementStatus, TranslationKey> = {
  held: "lawyerEarnings.stateHeld",
  released: "lawyerEarnings.stateReleased",
  settled: "lawyerEarnings.stateSettled",
  refunded: "lawyerEarnings.stateRefunded",
  partially_refunded: "lawyerEarnings.statePartiallyRefunded",
};

const SETTLEMENT_TONE: Record<SettlementStatus, string> = {
  held: "bg-muted text-muted-foreground",
  released: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  settled: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  refunded: "bg-muted text-muted-foreground",
  partially_refunded: "bg-muted text-muted-foreground",
};

// What the lawyer has earned and when it reaches their wallet
// (phase2-data-model.md §6). Read-only: withdrawing happens on its own
// page, which this one links to.
export default function LawyerEarningsPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("lawyerEarnings.title")} · LegalMateVN`);

  const [summary, setSummary] = useState<EarningsSummary | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [tab, setTab] = useState<SettlementStatus | "all">("all");

  useEffect(() => {
    let ignore = false;
    earningsService
      .getMyEarningsSummary()
      .then((data) => !ignore && setSummary(data))
      .catch(
        (err: unknown) =>
          !ignore &&
          setSummaryError(
            getApiErrorMessage(err) || t("lawyerEarnings.loadError"),
          ),
      );
    return () => {
      ignore = true;
    };
    // t only changes with the locale; the numbers don't need a refetch then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const queryFn = useCallback(
    (params: { page: number; limit: number }) =>
      earningsService.getMyEarnings({
        ...params,
        ...(tab === "all" ? {} : { settlementStatus: tab }),
      }),
    [tab],
  );
  const { items, meta, page, limit, setPage, isLoading, error } =
    usePaginatedQuery<EarningsRow>({ queryFn, deps: [tab] });

  const money = (amount: number) => formatVnd(amount, locale);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("lawyerEarnings.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("lawyerEarnings.subtitle")}
        </p>
      </div>

      {summaryError && (
        <p className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {summaryError}
        </p>
      )}

      <div
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        data-testid="earnings-summary"
      >
        <Tile
          icon={<Wallet className="size-5" />}
          label={t("lawyerEarnings.available")}
          hint={t("lawyerEarnings.availableHint")}
          amount={summary && money(summary.available)}
          testId="earnings-available"
          action={
            <Link
              href="/lawyer/withdraw"
              className="text-sm font-medium text-primary hover:underline"
            >
              {t("withdrawal.cta")}
            </Link>
          }
        />
        <Tile
          icon={<Clock className="size-5" />}
          label={t("lawyerEarnings.pending")}
          hint={
            summary?.nextSettleAt
              ? interpolate(t("lawyerEarnings.pendingNext"), {
                  date: formatDateTime(summary.nextSettleAt, locale),
                })
              : t("lawyerEarnings.pendingHint")
          }
          amount={summary && money(summary.pending)}
          testId="earnings-pending"
        />
        <Tile
          icon={<PiggyBank className="size-5" />}
          label={t("lawyerEarnings.totalEarned")}
          hint={interpolate(t("lawyerEarnings.totalEarnedHint"), {
            count: String(summary?.completedCount ?? 0),
          })}
          amount={summary && money(summary.totalEarned)}
          testId="earnings-total"
        />
        <Tile
          icon={<Receipt className="size-5" />}
          label={t("lawyerEarnings.totalFee")}
          hint={t("lawyerEarnings.totalFeeHint")}
          amount={summary && money(summary.totalFee)}
          testId="earnings-fee"
        />
      </div>

      {summary && summary.upcomingCount > 0 && (
        <p
          className="rounded-md border bg-card p-3 text-sm text-muted-foreground"
          data-testid="earnings-upcoming"
        >
          {interpolate(t("lawyerEarnings.upcoming"), {
            count: String(summary.upcomingCount),
            amount: money(summary.upcomingEarning),
          })}
        </p>
      )}

      <div
        role="tablist"
        className="inline-flex flex-wrap gap-1 rounded-lg border bg-card p-1"
      >
        {TABS.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={tab === item.value}
            onClick={() => setTab(item.value)}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm transition-colors",
              tab === item.value
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {t(item.label)}
          </button>
        ))}
      </div>

      <section className="rounded-lg border bg-card shadow-sm">
        {error ? (
          <p className="flex items-center gap-2 p-5 text-sm text-destructive">
            <AlertCircle className="size-5" />
            {getApiErrorMessage(error) || t("lawyerEarnings.loadError")}
          </p>
        ) : isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            {t("consultations.loading")}
          </div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("lawyerEarnings.empty")}
          </p>
        ) : (
          <ul className="divide-y" data-testid="earnings-list">
            {items.map((row) => (
              <li key={row.consultationSlug}>
                <Link
                  href={`/lawyer/consultations/${row.consultationSlug}`}
                  className="flex flex-col gap-2 p-4 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{row.serviceName}</p>
                    <p className="mt-0.5 truncate text-sm text-muted-foreground">
                      {row.clientName} · {formatDateTime(row.startAt, locale)}
                    </p>
                    <p
                      className={cn(
                        "mt-0.5 text-xs",
                        hasNewLawyerFee(row)
                          ? "font-medium text-emerald-700 dark:text-emerald-300"
                          : "text-muted-foreground",
                      )}
                      data-testid="earnings-fee-label"
                    >
                      {feeLabel(row, t)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
                    <span className="font-semibold">
                      {money(row.lawyerEarning)}
                    </span>
                    <span className="flex items-center gap-2">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-medium",
                          SETTLEMENT_TONE[row.settlementStatus],
                        )}
                      >
                        {t(SETTLEMENT_LABEL[row.settlementStatus])}
                      </span>
                      {row.settlementStatus === "released" && row.settleAt && (
                        <span className="text-xs text-muted-foreground">
                          {formatDateTime(row.settleAt, locale)}
                        </span>
                      )}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {meta && meta.total > 0 && (
        <Pagination
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          limit={limit}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}

function Tile({
  icon,
  label,
  hint,
  amount,
  testId,
  action,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
  amount: string | null;
  testId: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-card p-4 shadow-sm" data-testid={testId}>
      <div className="flex items-center gap-2 text-muted-foreground">
        {icon}
        <span className="text-sm font-medium">{label}</span>
      </div>
      <p className="mt-2 text-2xl font-bold">
        {amount ?? <span className="text-muted-foreground">—</span>}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
