"use client";

import { AlertCircle, CheckCircle2, Loader2, Plus, TicketPercent } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pagination } from "@/components/ui/pagination";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { APPLIES_TO_LABEL, discountLabel } from "@/lib/promotion";
import { cn } from "@/lib/utils";
import { VOUCHER_EMPTY, VOUCHER_TABS } from "@/lib/voucher";
import * as voucherService from "@/services/voucher.service";
import type { MyVoucher, UserVoucherStatus } from "@/types/voucher";

// The client's "Ví voucher" (accountant-voucher.md § B4 step 3, B7): add a
// running campaign's voucher by its code, and the usable / used / expired
// ones in three tabs, the one running out first on top.
export function VoucherWallet() {
  const { t } = useTranslation();
  useDocumentTitle(`${t("voucherWallet.title")} · LegalMateVN`);

  const [tab, setTab] = useState<UserVoucherStatus>("available");
  const [version, setVersion] = useState(0);
  const [code, setCode] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  // Whether a voucher can be used yet, as of opening the page.
  const [now] = useState(() => Date.now());

  const { items, meta, page, limit, setPage, isLoading, error } =
    usePaginatedQuery<MyVoucher>({
      queryFn: (params) => voucherService.getMyVouchers({ ...params, status: tab }),
      deps: [tab, version],
    });

  const handleAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    const typed = code.trim();
    if (!typed || isAdding) return;
    setAddError(null);
    setAdded(null);
    setIsAdding(true);
    try {
      const voucher = await voucherService.claimVoucher(typed);
      setCode("");
      setAdded(interpolate(t("voucherWallet.added"), { name: voucher.name }));
      setTab("available");
      setVersion((value) => value + 1);
    } catch (err: unknown) {
      setAddError(getApiErrorMessage(err) || t("voucherWallet.addError"));
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("voucherWallet.title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("voucherWallet.subtitle")}
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="rounded-lg border bg-card p-4 shadow-sm"
        data-testid="voucher-add"
      >
        <Label htmlFor="voucher-code">{t("voucherWallet.codeLabel")}</Label>
        <div className="mt-2 flex gap-2">
          <Input
            id="voucher-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder={t("voucherWallet.codePlaceholder")}
            maxLength={32}
            autoComplete="off"
            className="h-10 font-mono uppercase placeholder:font-sans placeholder:normal-case"
          />
          <Button type="submit" className="h-10" disabled={!code.trim() || isAdding}>
            {isAdding ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" />
            )}
            {t("voucherWallet.addCode")}
          </Button>
        </div>
        {addError && (
          <p className="mt-2 flex items-start gap-2 text-sm text-destructive" role="alert">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {addError}
          </p>
        )}
        {added && (
          <p
            className="mt-2 flex items-start gap-2 text-sm text-emerald-700 dark:text-emerald-400"
            role="status"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            {added}
          </p>
        )}
      </form>

      <div className="flex gap-1 rounded-lg border bg-card p-1 shadow-sm" role="tablist">
        {VOUCHER_TABS.map((option) => (
          <button
            key={option.status}
            type="button"
            role="tab"
            aria-selected={tab === option.status}
            onClick={() => setTab(option.status)}
            className={cn(
              "h-9 flex-1 rounded-md text-sm font-medium transition-colors",
              tab === option.status
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {t(option.label)}
          </button>
        ))}
      </div>

      {error ? (
        <p
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          role="alert"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {getApiErrorMessage(error) || t("voucherWallet.loadError")}
        </p>
      ) : isLoading && items.length === 0 ? (
        <div className="flex justify-center py-12">
          <Loader2 className="size-5 animate-spin text-primary" />
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-lg border bg-card py-12 text-center text-sm text-muted-foreground">
          {t(VOUCHER_EMPTY[tab])}
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2" data-testid="voucher-list">
          {items.map((voucher) => (
            <VoucherCard key={voucher.id} voucher={voucher} now={now} />
          ))}
        </div>
      )}

      {meta && meta.total > limit && (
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

// A ticket: what it takes off on the left, the campaign and its conditions
// on the right. Faded once used or expired.
function VoucherCard({ voucher, now }: { voucher: MyVoucher; now: number }) {
  const { t, locale } = useTranslation();
  const vnd = (amount: number) => formatVnd(amount, locale);
  const usable = voucher.status === "available";
  const notYet = usable && new Date(voucher.startsAt).getTime() > now;

  const conditions = [
    voucher.minPrice > 0
      ? interpolate(t("voucherWallet.minPrice"), { amount: vnd(voucher.minPrice) })
      : null,
    voucher.appliesTo !== "all" ? t(APPLIES_TO_LABEL[voucher.appliesTo]) : null,
    voucher.firstBookingOnly ? t("voucherWallet.firstBooking") : null,
  ].filter((value): value is string => value !== null);

  const when =
    voucher.status === "used"
      ? interpolate(t("voucherWallet.usedAt"), {
          date: formatDateTime(voucher.usedAt, locale),
        })
      : voucher.status === "expired"
        ? interpolate(t("voucherWallet.expiredAt"), {
            date: formatDateTime(voucher.endsAt, locale),
          })
        : notYet
          ? interpolate(t("voucherWallet.startsAt"), {
              date: formatDateTime(voucher.startsAt, locale),
            })
          : interpolate(t("voucherWallet.expiresAt"), {
              date: formatDateTime(voucher.endsAt, locale),
            });

  return (
    <div
      className={cn(
        "flex overflow-hidden rounded-lg border bg-card shadow-sm",
        !usable && "opacity-60",
      )}
      data-testid="voucher-card"
    >
      <div
        className={cn(
          "flex w-28 shrink-0 flex-col items-center justify-center gap-1 border-r border-dashed px-2 py-4 text-center",
          usable ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
        )}
      >
        <TicketPercent className="size-6" />
        <span className="text-xs font-medium">{t("voucherWallet.discountWord")}</span>
        <span className="text-base leading-tight font-bold break-words">
          {discountLabel(
            { ...voucher, maxDiscount: null },
            vnd,
            t("vouchers.upTo"),
          )}
        </span>
      </div>
      <div className="min-w-0 flex-1 space-y-1.5 p-3">
        <p className="text-sm font-semibold">{voucher.name}</p>
        {voucher.maxDiscount !== null && voucher.discountType === "percent" && (
          <p className="text-xs text-muted-foreground">
            {interpolate(t("voucherWallet.maxDiscount"), {
              amount: vnd(voucher.maxDiscount),
            })}
          </p>
        )}
        {voucher.description && (
          <p className="line-clamp-2 text-xs text-muted-foreground">
            {voucher.description}
          </p>
        )}
        {conditions.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {conditions.map((condition) => (
              <span
                key={condition}
                className="rounded border border-primary/30 px-1.5 py-0.5 text-[11px] text-primary"
              >
                {condition}
              </span>
            ))}
          </div>
        )}
        <p className={cn("text-xs", usable && !notYet ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
          {when}
        </p>
        <p className="text-[11px] text-muted-foreground">
          {voucher.source === "granted"
            ? t("voucherWallet.sourceGranted")
            : interpolate(t("voucherWallet.sourceCode"), { code: voucher.code ?? "" })}
        </p>
      </div>
    </div>
  );
}
