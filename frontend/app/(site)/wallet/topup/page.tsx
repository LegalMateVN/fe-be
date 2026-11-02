"use client";

import {
  AlertCircle,
  ArrowLeft,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  Info,
  Loader2,
  QrCode,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CancelTopupButton } from "@/components/wallet/cancel-topup-button";
import { RequireWalletOwner } from "@/components/wallet/require-wallet-owner";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import {
  PROVIDER_LABEL,
  QUICK_AMOUNTS,
  TOPUP_STATUS_BADGE,
  TOPUP_STATUS_LABEL,
} from "@/lib/topup";
import { cn } from "@/lib/utils";
import * as topupService from "@/services/topup.service";
import type { PaymentProvider, TopupOptions, TopupOrder } from "@/types/topup";

const RECENT_LIMIT = 5;

const PROVIDER_ICON: Record<PaymentProvider, React.ReactNode> = {
  payos: <QrCode className="size-5" />,
  momo: <CreditCard className="size-5" />,
};

// Top up the wallet: pick a gateway and an amount, then pay on the
// gateway's own page, which sends the user back to /wallet/topups/:orderCode.
export default function TopupPage() {
  return (
    <RequireWalletOwner>
      <TopupContent />
    </RequireWalletOwner>
  );
}

function TopupContent() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("topup.title")} · LegalMateVN`);

  const [options, setOptions] = useState<TopupOptions | null>(null);
  const [recent, setRecent] = useState<TopupOrder[]>([]);
  const [provider, setProvider] = useState<PaymentProvider | null>(null);
  const [amount, setAmount] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    Promise.all([
      topupService.getTopupOptions(),
      topupService.getTopups({ page: 1, limit: RECENT_LIMIT }),
    ])
      .then(([loaded, orders]) => {
        if (ignore) return;
        setOptions(loaded);
        setRecent(orders.items);
        setProvider(loaded.providers.find((p) => p.enabled)?.provider ?? null);
      })
      .catch(
        (err: unknown) =>
          !ignore && setError(getApiErrorMessage(err) || t("topup.loadError")),
      );
    return () => {
      ignore = true;
    };
    // t only changes with the locale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = options?.providers.find((p) => p.provider === provider);
  // Typically the user just came back from the gateway with the browser's
  // back button: offer to resume or cancel instead of starting over.
  const pendingOrder = recent.find(
    (order) => order.status === "pending" && order.checkoutUrl,
  );
  const replaceOrder = (updated: TopupOrder) =>
    setRecent((orders) =>
      orders.map((order) =>
        order.orderCode === updated.orderCode ? updated : order,
      ),
    );
  const parsedAmount = Number(amount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!options || !provider) return;
    setError(null);
    if (
      !Number.isInteger(parsedAmount) ||
      parsedAmount < options.minAmount ||
      parsedAmount > options.maxAmount
    ) {
      setError(
        interpolate(t("topup.amountRange"), {
          min: formatVnd(options.minAmount, locale),
          max: formatVnd(options.maxAmount, locale),
        }),
      );
      return;
    }
    setIsSubmitting(true);
    try {
      const order = await topupService.createTopup(provider, parsedAmount);
      if (!order.checkoutUrl) throw new Error("No checkout URL");
      // Leave for the gateway's payment page; it sends the user back.
      window.location.assign(order.checkoutUrl);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("topup.createError"));
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-muted/40 text-foreground">
      <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pt-6 pb-24 sm:px-6 sm:pb-6 lg:px-8">
        <div>
          <Link
            href="/wallet"
            className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground underline underline-offset-4 transition-colors hover:text-primary"
          >
            <ArrowLeft className="size-4" />
            {t("topup.backToWallet")}
          </Link>
          <h1 className="text-2xl font-bold">{t("topup.title")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("topup.subtitle")}
          </p>
        </div>

        {pendingOrder && (
          <div
            className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
            data-testid="topup-pending-banner"
          >
            <p className="flex items-start gap-2 text-sm">
              <Clock className="mt-0.5 size-4 shrink-0" />
              {interpolate(t("topup.pendingBanner"), {
                amount: formatVnd(pendingOrder.amount, locale),
                provider: t(PROVIDER_LABEL[pendingOrder.provider]),
              })}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href={pendingOrder.checkoutUrl ?? undefined}
                className={cn(buttonVariants(), "h-9")}
              >
                <ExternalLink className="size-4" />
                {t("topup.reopenCheckout")}
              </a>
              <CancelTopupButton
                orderCode={pendingOrder.orderCode}
                onDone={replaceOrder}
                className="h-9 bg-card"
              />
            </div>
          </div>
        )}

        {!options && !error ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-5 rounded-lg border bg-card p-5 shadow-sm"
          >
            <div>
              <h2 className="mb-2 text-sm font-semibold">
                {t("topup.methodLabel")}
              </h2>
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
                {options?.providers.map((option) => (
                  <button
                    key={option.provider}
                    type="button"
                    role="radio"
                    aria-checked={provider === option.provider}
                    disabled={!option.enabled || isSubmitting}
                    onClick={() => setProvider(option.provider)}
                    className={cn(
                      "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                      provider === option.provider
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border hover:border-primary/40 hover:bg-accent/40",
                    )}
                  >
                    <span className="mt-0.5 text-primary">
                      {PROVIDER_ICON[option.provider]}
                    </span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
                        {t(PROVIDER_LABEL[option.provider])}
                        {option.sandbox && (
                          <Badge variant="outline" className="text-[11px]">
                            {t("topup.sandboxBadge")}
                          </Badge>
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {option.enabled
                          ? t(
                              option.provider === "payos"
                                ? "topup.payosHint"
                                : "topup.momoHint",
                            )
                          : t("topup.providerOff")}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
              {selected?.sandbox && (
                <div className="mt-3 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                  <Info className="size-4 shrink-0" />
                  <span>{t("topup.sandboxHint")}</span>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="topup-amount"
                className="mb-2 block text-sm font-semibold"
              >
                {t("topup.amountLabel")}
              </label>
              <Input
                id="topup-amount"
                type="number"
                inputMode="numeric"
                min={options?.minAmount}
                max={options?.maxAmount}
                step={1000}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="200000"
                disabled={isSubmitting}
                className="h-11"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                {QUICK_AMOUNTS.map((quick) => (
                  <button
                    key={quick}
                    type="button"
                    onClick={() => setAmount(String(quick))}
                    disabled={isSubmitting}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium tabular-nums transition-colors disabled:opacity-50",
                      parsedAmount === quick
                        ? "border-primary bg-primary/5 text-primary"
                        : "hover:border-primary/40 hover:bg-accent/40",
                    )}
                  >
                    {formatVnd(quick, locale)}
                  </button>
                ))}
              </div>
              {options && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {interpolate(t("topup.amountRange"), {
                    min: formatVnd(options.minAmount, locale),
                    max: formatVnd(options.maxAmount, locale),
                  })}
                </p>
              )}
            </div>

            {error && (
              <p className="flex items-center gap-1.5 text-sm text-destructive">
                <AlertCircle className="size-4 shrink-0" />
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={!provider || isSubmitting}
              className="h-11 w-full"
            >
              {isSubmitting && <Loader2 className="mr-2 size-4 animate-spin" />}
              {t("topup.submit")}
            </Button>
          </form>
        )}

        {recent.length > 0 && (
          <section className="rounded-lg border bg-card shadow-sm">
            <h2 className="border-b px-5 py-4 text-base font-semibold">
              {t("topup.recentTitle")}
            </h2>
            <ul className="divide-y" data-testid="topup-recent">
              {recent.map((order) => (
                <li key={order.orderCode}>
                  <Link
                    href={`/wallet/topups/${order.orderCode}`}
                    className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-accent/40"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium tabular-nums">
                        {formatVnd(order.amount, locale)}
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          {t(PROVIDER_LABEL[order.provider])}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(order.createdAt, locale)}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={TOPUP_STATUS_BADGE[order.status]}
                    >
                      {t(TOPUP_STATUS_LABEL[order.status])}
                    </Badge>
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
