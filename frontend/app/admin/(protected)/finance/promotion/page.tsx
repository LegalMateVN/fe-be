"use client";

import {
  AlertCircle,
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  CheckCircle2,
  Landmark,
  Loader2,
  PiggyBank,
  QrCode,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import {
  FUNDING_SOURCE_LABEL,
  FUNDING_STATUS_BADGE,
  FUNDING_STATUS_LABEL,
} from "@/lib/promotion";
import { cn } from "@/lib/utils";
import { WALLET_TRANSACTION_LABEL } from "@/lib/wallet";
import * as promotionService from "@/services/promotion.service";
import { useAuthStore } from "@/store/auth-store";
import type {
  PromotionFunding,
  PromotionFundSummary,
  PromotionLedgerEntry,
} from "@/types/promotion";

type FundAction = "payos" | "manual" | "revenue" | "return";

const ACTIONS: {
  action: FundAction;
  label: TranslationKey;
  title: TranslationKey;
  hint: TranslationKey;
  icon: typeof QrCode;
}[] = [
  {
    action: "payos",
    label: "promotionFund.actionPayos",
    title: "promotionFund.dialogPayos",
    hint: "promotionFund.dialogPayosHint",
    icon: QrCode,
  },
  {
    action: "manual",
    label: "promotionFund.actionManual",
    title: "promotionFund.dialogManual",
    hint: "promotionFund.dialogManualHint",
    icon: Landmark,
  },
  {
    action: "revenue",
    label: "promotionFund.actionRevenue",
    title: "promotionFund.dialogRevenue",
    hint: "promotionFund.dialogRevenueHint",
    icon: ArrowDownToLine,
  },
  {
    action: "return",
    label: "promotionFund.actionReturn",
    title: "promotionFund.dialogReturn",
    hint: "promotionFund.dialogReturnHint",
    icon: ArrowUpFromLine,
  },
];

// The promotion fund (accountant-voucher.md § B2, B7): what it holds, what
// running campaigns were promised, what is free. Only the accountant puts
// money in (PayOS QR, a recorded transfer, fee revenue) or moves the free
// part back to revenue; the admin follows.
export default function PromotionFundPage() {
  // useSearchParams needs a Suspense boundary for the static build.
  return (
    <Suspense fallback={null}>
      <PromotionFund />
    </Suspense>
  );
}

function PromotionFund() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("promotionFund.title")} · LegalMateVN`);
  const canMove = useAuthStore((state) => state.user?.role) === "accountant";
  const vnd = (amount: number) => formatVnd(amount, locale);

  const [summary, setSummary] = useState<PromotionFundSummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [action, setAction] = useState<FundAction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Bumped after any move, so every part of the page reads again.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let ignore = false;
    promotionService
      .getPromotionFund()
      .then((loaded) => !ignore && setSummary(loaded))
      .catch(
        (err: unknown) =>
          !ignore &&
          setLoadError(getApiErrorMessage(err) ?? t("promotionFund.loadError")),
      );
    return () => {
      ignore = true;
    };
  }, [version, t]);

  const fundings = usePaginatedQuery<PromotionFunding>({
    queryFn: promotionService.getPromotionFundings,
    deps: [version],
    limit: 5,
  });
  const ledger = usePaginatedQuery<PromotionLedgerEntry>({
    queryFn: promotionService.getPromotionLedger,
    deps: [version],
  });
  const pending = fundings.items.filter(
    (funding) => funding.status === "pending" && funding.checkoutUrl,
  );

  const refresh = (message?: string) => {
    if (message) setNotice(message);
    setVersion((value) => value + 1);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href="/admin/finance"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            {t("promotionFund.backToFinance")}
          </Link>
          <h1 className="mt-2 text-2xl font-bold">{t("promotionFund.title")}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            {t(
              canMove
                ? "promotionFund.subtitle"
                : "promotionFund.subtitleViewOnly",
            )}
          </p>
        </div>
        {canMove && (
          <div className="flex flex-wrap gap-2" data-testid="fund-actions">
            {ACTIONS.map(({ action: value, label, icon: Icon }) => (
              <Button
                key={value}
                variant={value === "payos" ? "default" : "outline"}
                onClick={() => {
                  setNotice(null);
                  setAction(value);
                }}
              >
                <Icon className="size-4" />
                {t(label)}
              </Button>
            ))}
          </div>
        )}
      </div>

      <PayosResult onSettled={() => refresh()} />

      {notice && (
        <p
          className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
          role="status"
        >
          <CheckCircle2 className="size-4 shrink-0" />
          {notice}
        </p>
      )}
      {loadError && <ErrorBox message={loadError} />}

      <div
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
        data-testid="fund-summary"
      >
        <StatCard
          label={t("promotionFund.balance")}
          hint={t("promotionFund.balanceHint")}
          amount={summary && vnd(summary.balance)}
          testId="fund-balance"
        />
        <StatCard
          label={t("promotionFund.committed")}
          hint={
            summary
              ? interpolate(t("promotionFund.committedHint"), {
                  count: summary.activeCampaignCount,
                })
              : ""
          }
          amount={summary && vnd(summary.committed)}
          testId="fund-committed"
        />
        <StatCard
          label={t("promotionFund.free")}
          hint={t("promotionFund.freeHint")}
          amount={summary && vnd(summary.free)}
          highlight
          testId="fund-free"
        />
        <StatCard
          label={t("promotionFund.totalFunded")}
          amount={summary && vnd(summary.totalFunded)}
        />
        <StatCard
          label={t("promotionFund.totalSubsidized")}
          amount={summary && vnd(summary.totalSubsidized)}
        />
      </div>

      {pending.length > 0 && (
        <section className="rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
          <h2 className="text-sm font-semibold">
            {t("promotionFund.pendingTitle")}
          </h2>
          <ul className="mt-2 space-y-2">
            {pending.map((funding) => (
              <PendingFunding
                key={funding.id}
                funding={funding}
                canCancel={canMove}
                onChanged={() => refresh()}
              />
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">
          {t("promotionFund.fundingsTitle")}
        </h2>
        <div className="rounded-lg border bg-card shadow-sm">
          <FundingsTable
            items={fundings.items}
            isLoading={fundings.isLoading}
          />
        </div>
        {fundings.meta && fundings.meta.total > fundings.limit && (
          <Pagination
            page={fundings.page}
            totalPages={fundings.meta.totalPages}
            total={fundings.meta.total}
            limit={fundings.limit}
            onPageChange={fundings.setPage}
          />
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">
          {t("promotionFund.ledgerTitle")}
        </h2>
        <div className="rounded-lg border bg-card shadow-sm">
          <LedgerTable items={ledger.items} isLoading={ledger.isLoading} />
        </div>
        {ledger.meta && ledger.meta.total > 0 && (
          <Pagination
            page={ledger.page}
            totalPages={ledger.meta.totalPages}
            total={ledger.meta.total}
            limit={ledger.limit}
            onPageChange={ledger.setPage}
          />
        )}
      </section>

      <FundActionDialog
        key={action ?? "closed"}
        action={action}
        free={summary?.free ?? null}
        onClose={() => setAction(null)}
        onDone={(message) => {
          setAction(null);
          refresh(message);
        }}
      />
    </div>
  );
}

// Back from PayOS (?funding=<orderCode>): asks every 3 seconds until PayOS
// has answered, the same way the top-up result page does.
function PayosResult({ onSettled }: { onSettled: () => void }) {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const orderCode = Number(useSearchParams().get("funding")) || null;
  const [funding, setFunding] = useState<PromotionFunding | null>(null);

  useEffect(() => {
    if (!orderCode) return;
    let stopped = false;
    let attempts = 0;
    const ask = async () => {
      try {
        const answer = await promotionService.getPayosFunding(orderCode);
        if (stopped) return;
        setFunding(answer);
        if (answer.status !== "pending") {
          onSettled();
          return;
        }
      } catch {
        // Try again: PayOS or the network may be slow.
      }
      if (!stopped && ++attempts < 100) setTimeout(ask, 3_000);
    };
    void ask();
    return () => {
      stopped = true;
    };
    // onSettled is a fresh closure each render; asking again is not wanted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderCode]);

  if (!orderCode || !funding) return null;
  const amount = formatVnd(funding.amount, locale);
  const tone =
    funding.status === "paid"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
      : funding.status === "pending"
        ? "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-300"
        : "border-destructive/30 bg-destructive/10 text-destructive";
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm",
        tone,
      )}
      role="status"
      data-testid="payos-result"
    >
      <span className="flex items-center gap-2">
        {funding.status === "pending" ? (
          <Loader2 className="size-4 animate-spin" />
        ) : funding.status === "paid" ? (
          <CheckCircle2 className="size-4" />
        ) : (
          <AlertCircle className="size-4" />
        )}
        {funding.status === "pending"
          ? interpolate(t("promotionFund.resultPending"), { amount })
          : funding.status === "paid"
            ? interpolate(t("promotionFund.resultPaid"), { amount })
            : interpolate(t("promotionFund.resultClosed"), {
                amount,
                status: t(FUNDING_STATUS_LABEL[funding.status]),
              })}
      </span>
      {funding.status !== "pending" && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.replace("/admin/finance/promotion")}
        >
          {t("common.close")}
        </Button>
      )}
    </div>
  );
}

function PendingFunding({
  funding,
  canCancel,
  onChanged,
}: {
  funding: PromotionFunding;
  canCancel: boolean;
  onChanged: () => void;
}) {
  const { t, locale } = useTranslation();
  const [isCancelling, setIsCancelling] = useState(false);
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span>
        <span className="font-medium">{formatVnd(funding.amount, locale)}</span>
        <span className="text-muted-foreground">
          {" · "}
          {formatDateTime(funding.createdAt, locale)}
          {funding.note && ` · ${funding.note}`}
        </span>
      </span>
      <span className="flex gap-2">
        <a
          href={funding.checkoutUrl ?? "#"}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-7 items-center gap-1 rounded-md border bg-background px-2.5 text-xs font-medium hover:bg-muted"
        >
          <QrCode className="size-3.5" />
          {t("promotionFund.openQr")}
        </a>
        {canCancel && (
          <Button
            variant="outline"
            size="sm"
            disabled={isCancelling}
            onClick={async () => {
              setIsCancelling(true);
              try {
                await promotionService.cancelPayosFunding(funding.orderCode!);
              } finally {
                setIsCancelling(false);
                onChanged();
              }
            }}
          >
            {t("promotionFund.cancelPayos")}
          </Button>
        )}
      </span>
    </li>
  );
}

function FundingsTable({
  items,
  isLoading,
}: {
  items: PromotionFunding[];
  isLoading: boolean;
}) {
  const { t, locale } = useTranslation();
  if (isLoading && items.length === 0) return <Spinner />;
  if (items.length === 0) return <Empty />;
  return (
    <Table data-testid="fund-fundings">
      <TableHeader>
        <TableRow>
          <TableHead>{t("promotionFund.colTime")}</TableHead>
          <TableHead>{t("promotionFund.colSource")}</TableHead>
          <TableHead className="text-right">
            {t("promotionFund.colAmount")}
          </TableHead>
          <TableHead>{t("common.statusLabel")}</TableHead>
          <TableHead>{t("promotionFund.colDetail")}</TableHead>
          <TableHead>{t("promotionFund.colBy")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((funding) => (
          <TableRow key={funding.id}>
            <TableCell className="whitespace-nowrap text-sm">
              {formatDateTime(funding.createdAt, locale)}
            </TableCell>
            <TableCell className="text-sm">
              {t(FUNDING_SOURCE_LABEL[funding.source])}
            </TableCell>
            <TableCell className="text-right font-medium">
              {formatVnd(funding.amount, locale)}
            </TableCell>
            <TableCell>
              <Badge
                variant="outline"
                className={FUNDING_STATUS_BADGE[funding.status]}
              >
                {t(FUNDING_STATUS_LABEL[funding.status])}
              </Badge>
            </TableCell>
            <TableCell className="max-w-64 text-xs text-muted-foreground">
              {[funding.bankReference, funding.note].filter(Boolean).join(" · ")}
            </TableCell>
            <TableCell className="text-sm">{funding.createdByName}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function LedgerTable({
  items,
  isLoading,
}: {
  items: PromotionLedgerEntry[];
  isLoading: boolean;
}) {
  const { t, locale } = useTranslation();
  if (isLoading && items.length === 0) return <Spinner />;
  if (items.length === 0) return <Empty />;
  return (
    <Table data-testid="fund-ledger">
      <TableHeader>
        <TableRow>
          <TableHead>{t("promotionFund.colTime")}</TableHead>
          <TableHead>{t("promotionFund.colType")}</TableHead>
          <TableHead className="text-right">
            {t("promotionFund.colAmount")}
          </TableHead>
          <TableHead className="text-right">
            {t("promotionFund.colBalanceAfter")}
          </TableHead>
          <TableHead>{t("promotionFund.colDetail")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((entry) => (
          <TableRow key={entry.id}>
            <TableCell className="whitespace-nowrap text-sm">
              {formatDateTime(entry.createdAt, locale)}
            </TableCell>
            <TableCell className="text-sm">
              {t(WALLET_TRANSACTION_LABEL[entry.type])}
            </TableCell>
            <TableCell
              className={cn(
                "text-right font-medium",
                entry.direction === "credit"
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-destructive",
              )}
            >
              {entry.direction === "credit" ? "+" : "−"}
              {formatVnd(entry.amount, locale)}
            </TableCell>
            <TableCell className="text-right text-sm">
              {formatVnd(entry.balanceAfter, locale)}
            </TableCell>
            <TableCell className="max-w-72 text-xs text-muted-foreground">
              {[entry.note, entry.createdByName].filter(Boolean).join(" · ")}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

// One form for the four moves; which fields it asks depends on the move.
function FundActionDialog({
  action,
  free,
  onClose,
  onDone,
}: {
  action: FundAction | null;
  free: number | null;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { t, locale } = useTranslation();
  const [amount, setAmount] = useState("");
  const [bankReference, setBankReference] = useState("");
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const config = ACTIONS.find((item) => item.action === action);

  const value = Number(amount);
  const isValid =
    Number.isInteger(value) &&
    value >= 1_000 &&
    (action !== "manual" || bankReference.trim().length > 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!action || !isValid) return;
    setError(null);
    setIsSaving(true);
    const trimmedNote = note.trim() || undefined;
    try {
      if (action === "payos") {
        const funding = await promotionService.fundThroughPayos(
          value,
          trimmedNote,
        );
        // PayOS's page; it sends the accountant back here with ?funding=.
        window.location.href = funding.checkoutUrl!;
        return;
      }
      if (action === "manual") {
        await promotionService.recordManualFunding(
          value,
          bankReference.trim(),
          trimmedNote,
        );
      } else if (action === "revenue") {
        await promotionService.fundFromRevenue(value, trimmedNote);
      } else {
        await promotionService.returnToRevenue(value, trimmedNote);
      }
      onDone(t("promotionFund.saved"));
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("promotionFund.saveError"));
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={action !== null}
      onOpenChange={(open) => !open && !isSaving && onClose()}
    >
      <DialogContent className="sm:max-w-md" data-testid="fund-dialog">
        {config && (
          <form onSubmit={handleSubmit} noValidate>
            <DialogHeader>
              <DialogTitle>{t(config.title)}</DialogTitle>
              <DialogDescription>{t(config.hint)}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="fund-amount">
                  {t("promotionFund.amountLabel")}
                </Label>
                <Input
                  id="fund-amount"
                  type="number"
                  inputMode="numeric"
                  min={1_000}
                  step={1_000}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
                {action === "return" && free !== null && (
                  <p className="text-xs text-muted-foreground">
                    {t("promotionFund.free")}: {formatVnd(free, locale)}
                  </p>
                )}
              </div>
              {action === "manual" && (
                <div className="space-y-2">
                  <Label htmlFor="fund-reference">
                    {t("promotionFund.bankReferenceLabel")}
                  </Label>
                  <Input
                    id="fund-reference"
                    autoComplete="off"
                    maxLength={255}
                    value={bankReference}
                    onChange={(e) => setBankReference(e.target.value)}
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="fund-note">{t("promotionFund.noteLabel")}</Label>
                <Input
                  id="fund-note"
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
              {error && <ErrorBox message={error} />}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isSaving}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="submit"
                disabled={!isValid || isSaving}
                data-testid="fund-dialog-submit"
              >
                {isSaving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <PiggyBank className="size-4" />
                )}
                {t(
                  action === "payos"
                    ? "promotionFund.openPayos"
                    : "promotionFund.submit",
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function StatCard({
  label,
  hint,
  amount,
  highlight = false,
  testId,
}: {
  label: string;
  hint?: string;
  amount: string | null;
  highlight?: boolean;
  testId?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border bg-card p-4 shadow-sm",
        // Good news, not a warning: what the fund can still promise.
        highlight &&
          "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/20",
      )}
      data-testid={testId}
    >
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{amount ?? "—"}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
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

function Spinner() {
  return (
    <div className="flex justify-center py-10">
      <Loader2 className="size-5 animate-spin text-primary" />
    </div>
  );
}

function Empty() {
  const { t } = useTranslation();
  return (
    <p className="py-10 text-center text-sm text-muted-foreground">
      {t("promotionFund.empty")}
    </p>
  );
}
