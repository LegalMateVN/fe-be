"use client";

import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Clock,
  Loader2,
  Plus,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { formatDateTime } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import { WALLET_TRANSACTION_LABEL } from "@/lib/wallet";
import * as walletService from "@/services/wallet.service";
import type { WalletSummary, WalletTransaction } from "@/types/wallet";

// The wallet itself — balances and the ledger history — for a client
// (/wallet, on the site) or a lawyer (/lawyer/wallet, in the portal); each
// page draws its own frame around it.
export function WalletContent({ isLawyer }: { isLawyer: boolean }) {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("wallet.title")} · LegalMateVN`);

  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    walletService
      .getMyWallet()
      .then((wallet) => !ignore && setSummary(wallet))
      .catch(
        (err: unknown) =>
          !ignore &&
          setSummaryError(getApiErrorMessage(err) || t("wallet.loadError")),
      );
    return () => {
      ignore = true;
    };
    // t only changes with the locale; the balances don't need a refetch then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const {
    items: transactions,
    meta,
    page,
    limit,
    setPage,
    isLoading,
    error: historyError,
  } = usePaginatedQuery<WalletTransaction>({
    queryFn: walletService.getMyTransactions,
  });

  // A user's pending bucket only fills for lawyers (earnings in the dispute
  // window); show it to anyone who somehow has some.
  const showPending = isLawyer || (summary?.pendingBalance ?? 0) > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("wallet.title")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("wallet.subtitle")}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          {/* Topping up is the client's; a lawyer's wallet only ever fills
              from their earnings, and the top-up pages live on the public
              site a lawyer has no way into (§2). */}
          {!isLawyer && (
            <Link
              href="/wallet/topup"
              className={cn(buttonVariants(), "h-10 w-full sm:w-auto")}
            >
              <Plus className="size-4" />
              {t("topup.cta")}
            </Link>
          )}
          <Link
            href={isLawyer ? "/lawyer/withdraw" : "/wallet/withdraw"}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "h-10 w-full sm:w-auto",
            )}
          >
            <Banknote className="size-4" />
            {t("withdrawal.cta")}
          </Link>
        </div>
      </div>

      {summaryError && <ErrorBox message={summaryError} />}

      <div
        className={cn(
          "grid grid-cols-1 gap-4",
          showPending && "sm:grid-cols-2",
        )}
        data-testid="wallet-summary"
      >
        <BalanceCard
          icon={<Wallet className="size-5" />}
          label={t("wallet.available")}
          hint={t("wallet.availableHint")}
          amount={summary ? formatVnd(summary.balance, locale) : null}
          testId="wallet-balance"
        />
        {showPending && (
          <BalanceCard
            icon={<Clock className="size-5" />}
            label={t("wallet.pending")}
            hint={t("wallet.pendingHint")}
            amount={summary ? formatVnd(summary.pendingBalance, locale) : null}
            testId="wallet-pending"
          />
        )}
      </div>

      <section className="rounded-lg border bg-card shadow-sm">
        <h2 className="border-b px-5 py-4 text-lg font-semibold">
          {t("wallet.historyTitle")}
        </h2>
        {historyError ? (
          <div className="p-5">
            <ErrorBox
              message={
                getApiErrorMessage(historyError) || t("wallet.loadError")
              }
            />
          </div>
        ) : isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            {t("wallet.loading")}
          </div>
        ) : transactions.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("wallet.empty")}
          </p>
        ) : (
          <ul className="divide-y" data-testid="wallet-history">
            {transactions.map((transaction) => (
              <TransactionRow key={transaction.id} transaction={transaction} />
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

function BalanceCard({
  icon,
  label,
  hint,
  amount,
  testId,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
  amount: string | null;
  testId: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-5 shadow-sm">
      <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <span className="text-primary">{icon}</span>
        {label}
      </div>
      <p className="mt-2 text-2xl font-bold tabular-nums" data-testid={testId}>
        {amount ?? <Loader2 className="size-5 animate-spin text-primary" />}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function TransactionRow({ transaction }: { transaction: WalletTransaction }) {
  const { t, locale } = useTranslation();
  const isCredit = transaction.direction === "credit";
  const isPending = transaction.bucket === "pending";

  return (
    <li className="flex items-start gap-3 px-5 py-3.5">
      <span
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
          isCredit
            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
            : "bg-muted text-muted-foreground",
        )}
      >
        {isCredit ? (
          <ArrowDownLeft className="size-4" />
        ) : (
          <ArrowUpRight className="size-4" />
        )}
      </span>
      {/* Two rows — label | amount, then time + badge | balance — so the
          wide balance never squeezes the label onto extra lines. */}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 text-sm font-medium">
            {t(WALLET_TRANSACTION_LABEL[transaction.type])}
          </p>
          <p
            className={cn(
              "text-sm font-semibold whitespace-nowrap tabular-nums",
              isCredit
                ? "text-emerald-700 dark:text-emerald-300"
                : "text-foreground",
            )}
          >
            {isCredit ? "+" : "−"}
            {formatVnd(transaction.amount, locale)}
          </p>
        </div>
        {transaction.note && (
          <p className="mt-0.5 break-words text-xs text-muted-foreground">
            {transaction.note}
          </p>
        )}
        <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <span className="whitespace-nowrap">
              {formatDateTime(transaction.createdAt, locale)}
            </span>
            {isPending && (
              <Badge variant="outline" className="text-[11px]">
                {t("wallet.pendingBadge")}
              </Badge>
            )}
          </span>
          <span className="ml-auto whitespace-nowrap tabular-nums">
            {t(isPending ? "wallet.pendingAfter" : "wallet.balanceAfter")}{" "}
            {formatVnd(transaction.balanceAfter, locale)}
          </span>
        </div>
      </div>
    </li>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
      <AlertCircle className="size-5 shrink-0" /> {message}
    </div>
  );
}
