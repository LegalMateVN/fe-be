"use client";

import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  Clock,
  Loader2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ExportExcelButton } from "@/components/export/export-excel-button";
import { Badge } from "@/components/ui/badge";
import { FilterSelect } from "@/components/ui/filter-select";
import { Pagination } from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useExcelExport } from "@/hooks/use-excel-export";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { financeReport } from "@/lib/excel-reports/finance";
import { formatDateTime } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import { CONSULTATION_STATUS_LABEL } from "@/lib/consultation";
import { WALLET_TRANSACTION_LABEL } from "@/lib/wallet";
import * as financeService from "@/services/finance.service";
import type {
  FinanceSummary,
  FinanceTransaction,
  HeldConsultation,
} from "@/types/finance";
import type { WalletTransactionType } from "@/types/wallet";

type TypeFilter = "all" | WalletTransactionType;

// Where the platform's money is and everything that moved it
// (phase2-data-model.md §6). Read-only: money is moved from the wallet,
// top-up and withdrawal screens, never from here.
export default function AdminFinancePage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("adminFinance.title")} · LegalMateVN`);

  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [type, setType] = useState<TypeFilter>("all");
  const exportExcel = useExcelExport();

  useEffect(() => {
    let ignore = false;
    financeService
      .getFinanceSummary()
      .then((loaded) => !ignore && setSummary(loaded))
      .catch(
        (err: unknown) =>
          !ignore &&
          setSummaryError(
            getApiErrorMessage(err) ?? t("adminFinance.loadError"),
          ),
      );
    return () => {
      ignore = true;
    };
    // t only changes with the locale; the totals don't need a refetch then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { items, meta, page, limit, setPage, isLoading, error } =
    usePaginatedQuery<FinanceTransaction>({
      queryFn: (params) =>
        financeService.getFinanceTransactions({
          ...params,
          ...(type === "all" ? {} : { type }),
        }),
      deps: [type],
    });

  // The money ESCROW is holding, its own list: an admin reads it to find
  // consultations nothing is going to move on its own.
  const {
    items: held,
    meta: heldMeta,
    page: heldPage,
    limit: heldLimit,
    setPage: setHeldPage,
    isLoading: heldLoading,
    error: heldError,
  } = usePaginatedQuery<HeldConsultation>({
    queryFn: financeService.getHeldConsultations,
    limit: 5,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("adminFinance.title")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("adminFinance.subtitle")}
          </p>
        </div>
        <ExportExcelButton
          onExport={async () => exportExcel(await financeReport(t, type))}
        />
      </div>

      {summaryError ? <ErrorBox message={summaryError} /> : null}

      {/* Where the money sits right now. */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<Wallet className="size-5" />}
          label={t("adminFinance.ownerBalance")}
          hint={t("adminFinance.ownerBalanceHint")}
          amount={summary && formatVnd(summary.ownerBalance, locale)}
          testId="finance-owner-balance"
        />
        <StatCard
          icon={<Clock className="size-5" />}
          label={t("adminFinance.escrow")}
          hint={t("adminFinance.escrowHint")}
          amount={summary && formatVnd(summary.escrowBalance, locale)}
          testId="finance-escrow"
        />
        <StatCard
          icon={<TrendingUp className="size-5" />}
          label={t("adminFinance.revenue")}
          hint={t("adminFinance.revenueHint")}
          amount={summary && formatVnd(summary.platformRevenue, locale)}
          testId="finance-revenue"
        />
        <StatCard
          icon={<Banknote className="size-5" />}
          label={t("adminFinance.pendingWithdrawals")}
          hint={
            summary
              ? interpolate(t("adminFinance.pendingWithdrawalsHint"), {
                  count: summary.pendingWithdrawalCount,
                })
              : ""
          }
          amount={summary && formatVnd(summary.pendingWithdrawalAmount, locale)}
          testId="finance-pending-withdrawals"
          href="/admin/withdrawals"
        />
      </div>

      {/* What has flowed through since the beginning. */}
      <section className="rounded-lg border bg-card p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold">
          {t("adminFinance.flowsTitle")}
        </h2>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
          <Flow
            label={t("adminFinance.totalTopup")}
            amount={summary && formatVnd(summary.totalTopup, locale)}
          />
          <Flow
            label={t("adminFinance.totalPayout")}
            amount={summary && formatVnd(summary.totalWithdrawalPayout, locale)}
          />
          <Flow
            label={t("adminFinance.totalFee")}
            amount={summary && formatVnd(summary.totalPlatformFee, locale)}
          />
          <Flow
            label={t("adminFinance.netAdjustment")}
            amount={summary && formatVnd(summary.netAdjustment, locale)}
          />
          <Flow
            label={t("adminFinance.deletionRefund")}
            amount={
              summary && formatVnd(summary.totalAccountDeletionRefund, locale)
            }
          />
          <Flow
            label={t("adminFinance.ownerPending")}
            amount={summary && formatVnd(summary.ownerPendingBalance, locale)}
          />
        </dl>

        {summary ? (
          <p
            className={cn(
              "mt-4 flex items-start gap-2 rounded-md border p-3 text-sm",
              summary.balanced
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                : "border-destructive/30 bg-destructive/10 text-destructive",
            )}
            data-testid="finance-balance-check"
          >
            {summary.balanced ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
            )}
            <span>
              {summary.balanced
                ? t("adminFinance.balanced")
                : interpolate(t("adminFinance.unbalanced"), {
                    difference: formatVnd(
                      summary.walletsTotal - summary.expectedTotal,
                      locale,
                    ),
                  })}
            </span>
          </p>
        ) : null}
      </section>

      {/* What ESCROW is holding, and which of it nobody is moving. */}
      <section className="rounded-lg border bg-card shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold">
              {t("adminFinance.heldTitle")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("adminFinance.heldSubtitle")}
            </p>
          </div>
          {summary && summary.overdueConsultationCount > 0 && (
            <p
              className="flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300"
              data-testid="finance-overdue"
            >
              <AlertTriangle className="size-4 shrink-0" />
              {interpolate(t("adminFinance.overdue"), {
                count: summary.overdueConsultationCount,
                amount: formatVnd(summary.overdueConsultationAmount, locale),
              })}
              <Link
                href="/admin/consultations?tab=overdue"
                className="font-medium whitespace-nowrap underline underline-offset-2"
              >
                {t("adminConsultations.seeOverdue")}
              </Link>
            </p>
          )}
        </div>
        {heldError ? (
          <div className="p-5">
            <ErrorBox
              message={
                getApiErrorMessage(heldError) ?? t("adminFinance.loadError")
              }
            />
          </div>
        ) : heldLoading && held.length === 0 ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        ) : held.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("adminFinance.heldEmpty")}
          </p>
        ) : (
          <Table data-testid="finance-held">
            <TableHeader>
              <TableRow>
                <TableHead>{t("adminFinance.heldConsultation")}</TableHead>
                <TableHead>{t("adminFinance.heldParties")}</TableHead>
                <TableHead>{t("adminFinance.heldEnded")}</TableHead>
                <TableHead className="text-right">
                  {t("adminFinance.amount")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {held.map((row) => (
                <TableRow key={row.slug}>
                  <TableCell>
                    <Link
                      href={`/admin/consultations/${row.slug}`}
                      className="block max-w-64 truncate text-sm font-medium hover:underline"
                    >
                      {row.serviceName}
                    </Link>
                    <Badge variant="outline" className="mt-1">
                      {t(CONSULTATION_STATUS_LABEL[row.status])}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">
                    <span className="block max-w-48 truncate">
                      {row.clientName}
                    </span>
                    <span className="block max-w-48 truncate text-xs text-muted-foreground">
                      {row.lawyerName}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {formatDateTime(row.endAt, locale)}
                    {row.overdueSince && (
                      <span className="mt-1 flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="size-3" />
                        {t("adminFinance.heldOverdueRow")}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-medium whitespace-nowrap">
                    {formatVnd(row.price, locale)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {heldMeta && heldMeta.total > 0 && (
          <div className="border-t p-4">
            <Pagination
              page={heldPage}
              totalPages={heldMeta.totalPages}
              total={heldMeta.total}
              limit={heldLimit}
              onPageChange={setHeldPage}
            />
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">
          {t("adminFinance.ledgerTitle")}
        </h2>
        <FilterSelect
          label={t("adminFinance.typeFilter")}
          value={type}
          onValueChange={(value) => setType(value as TypeFilter)}
          options={[
            { value: "all", label: t("common.all") },
            ...(
              Object.keys(WALLET_TRANSACTION_LABEL) as WalletTransactionType[]
            ).map((value) => ({
              value,
              label: t(WALLET_TRANSACTION_LABEL[value]),
            })),
          ]}
        />
      </div>

      <div className="rounded-lg border bg-card shadow-sm">
        {error ? (
          <div className="p-5">
            <ErrorBox
              message={getApiErrorMessage(error) ?? t("adminFinance.loadError")}
            />
          </div>
        ) : isLoading && items.length === 0 ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("adminFinance.empty")}
          </p>
        ) : (
          <Table data-testid="finance-ledger">
            <TableHeader>
              <TableRow>
                <TableHead>{t("adminFinance.wallet")}</TableHead>
                <TableHead>{t("adminFinance.type")}</TableHead>
                <TableHead className="text-right">
                  {t("adminFinance.amount")}
                </TableHead>
                <TableHead className="text-right">
                  {t("adminFinance.balanceAfter")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <span className="block text-sm font-medium">
                      {row.walletCode ??
                        row.ownerName ??
                        t("adminFinance.unknownOwner")}
                    </span>
                    <span className="block max-w-56 truncate text-xs text-muted-foreground">
                      {row.ownerEmail ?? t("adminFinance.systemWallet")}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {formatDateTime(row.createdAt, locale)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {t(WALLET_TRANSACTION_LABEL[row.type])}
                    </Badge>
                    {row.bucket === "pending" && (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {t("wallet.pending")}
                      </span>
                    )}
                    {row.note && (
                      <span className="mt-1 block max-w-64 truncate text-xs text-muted-foreground">
                        {row.note}
                      </span>
                    )}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-right font-medium whitespace-nowrap",
                      row.direction === "credit"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-destructive",
                    )}
                  >
                    <span className="inline-flex items-center gap-1">
                      {row.direction === "credit" ? (
                        <ArrowDownLeft className="size-3.5" />
                      ) : (
                        <ArrowUpRight className="size-3.5" />
                      )}
                      {formatVnd(row.amount, locale)}
                    </span>
                  </TableCell>
                  <TableCell className="text-right text-sm whitespace-nowrap text-muted-foreground">
                    {formatVnd(row.balanceAfter, locale)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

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

function StatCard({
  icon,
  label,
  hint,
  amount,
  testId,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
  amount: string | null;
  testId: string;
  href?: string;
}) {
  const card = (
    <div
      className={cn(
        "h-full rounded-lg border bg-card p-5 shadow-sm",
        href && "transition-colors hover:border-primary/40 hover:bg-accent/40",
      )}
    >
      <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <span className="text-primary">{icon}</span>
        {label}
      </div>
      <p className="mt-2 text-xl font-bold" data-testid={testId}>
        {amount ?? "—"}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
  return href ? <Link href={href}>{card}</Link> : card;
}

function Flow({ label, amount }: { label: string; amount: string | null }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b pb-2 last:border-b-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium whitespace-nowrap">{amount ?? "—"}</dd>
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <p
      className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
      role="alert"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      {message}
    </p>
  );
}
