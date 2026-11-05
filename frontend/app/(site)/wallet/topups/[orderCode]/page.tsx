"use client";

import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  RotateCcw,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { CancelTopupButton } from "@/components/wallet/cancel-topup-button";
import { RequireWalletOwner } from "@/components/wallet/require-wallet-owner";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { formatDateTime } from "@/lib/lawyer";
import { PROVIDER_LABEL } from "@/lib/topup";
import { cn } from "@/lib/utils";
import * as topupService from "@/services/topup.service";
import type { TopupOrder } from "@/types/topup";

// The gateway confirms a payment within seconds; polling stops after a
// minute and leaves a manual refresh (the reconcile job keeps checking).
const POLL_INTERVAL_MS = 3000;
const MAX_POLLS = 20;
// After the gateway already said the attempt failed, a few checks are enough.
const MAX_POLLS_AFTER_FAILED_ATTEMPT = 3;

// What the gateway put on the way back about this attempt — a display hint
// only; the order's status always comes from the backend. MoMo adds
// resultCode (0 = paid); PayOS adds cancel=true when the user cancelled.
function gatewaySaysNotPaid(params: URLSearchParams): boolean {
  const momoResult = params.get("resultCode");
  return (
    (momoResult !== null && momoResult !== "0") ||
    params.get("cancel") === "true"
  );
}

// Where PayOS / MoMo send the user back, paid or not. Each fetch makes the
// backend check the order with the gateway, so it doesn't depend on the
// gateway's webhook reaching the server.
export default function TopupResultPage() {
  return (
    <RequireWalletOwner>
      <TopupResult />
    </RequireWalletOwner>
  );
}

function TopupResult() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("topup.resultTitle")} · LegalMateVN`);
  const { orderCode } = useParams<{ orderCode: string }>();
  const attemptFailed = gatewaySaysNotPaid(useSearchParams());
  const maxPolls = attemptFailed ? MAX_POLLS_AFTER_FAILED_ATTEMPT : MAX_POLLS;

  const [order, setOrder] = useState<TopupOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPolling, setIsPolling] = useState(true);
  const polls = useRef(0);

  const load = useCallback(async () => {
    try {
      const loaded = await topupService.getTopup(orderCode);
      setOrder(loaded);
      setError(null);
      return loaded.status;
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("topup.loadError"));
      return null;
    }
    // t only changes with the locale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderCode]);

  useEffect(() => {
    if (!isPolling) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const tick = async () => {
      const status = await load();
      polls.current += 1;
      if (stopped) return;
      if (status === "pending" && polls.current < maxPolls) {
        timer = setTimeout(tick, POLL_INTERVAL_MS);
      } else {
        setIsPolling(false);
      }
    };
    void tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [isPolling, load, maxPolls]);

  const handleRefresh = () => {
    polls.current = 0;
    setIsPolling(true);
  };

  return (
    <div className="bg-muted/40 text-foreground">
      <div className="mx-auto w-full max-w-lg px-4 py-10 sm:px-6">
        <div
          className="rounded-lg border bg-card p-6 text-center shadow-sm"
          data-testid="topup-result"
        >
          {error && !order ? (
            <>
              <AlertCircle className="mx-auto size-12 text-destructive" />
              <p className="mt-4 text-sm text-destructive">{error}</p>
            </>
          ) : !order ? (
            <Loader2 className="mx-auto size-8 animate-spin text-primary" />
          ) : (
            <ResultBody
              order={order}
              isPolling={isPolling}
              attemptFailed={attemptFailed}
              onRefresh={handleRefresh}
            />
          )}

          {order?.status === "pending" && (
            <CancelTopupButton
              orderCode={order.orderCode}
              onDone={(updated) => {
                setOrder(updated);
                setIsPolling(false);
              }}
              className="mt-3 h-9 text-destructive hover:text-destructive"
            />
          )}

          {order && (
            <dl className="mt-6 grid grid-cols-2 gap-y-2 rounded-lg border bg-muted/40 p-4 text-left text-sm">
              <dt className="text-muted-foreground">
                {t("topup.amountLabel")}
              </dt>
              <dd className="text-right font-semibold tabular-nums">
                {formatVnd(order.amount, locale)}
              </dd>
              <dt className="text-muted-foreground">
                {t("topup.methodLabel")}
              </dt>
              <dd className="text-right">
                {t(PROVIDER_LABEL[order.provider])}
              </dd>
              <dt className="text-muted-foreground">{t("topup.orderCode")}</dt>
              <dd className="text-right font-mono text-xs leading-5">
                {order.orderCode}
              </dd>
              <dt className="text-muted-foreground">{t("topup.createdAt")}</dt>
              <dd className="text-right">
                {formatDateTime(order.createdAt, locale)}
              </dd>
            </dl>
          )}

          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link href="/wallet" className={cn(buttonVariants(), "h-10")}>
              {t("topup.backToWallet")}
            </Link>
            {order &&
              ["cancelled", "expired", "failed"].includes(order.status) && (
                <Link
                  href="/wallet/topup"
                  className={cn(buttonVariants({ variant: "outline" }), "h-10")}
                >
                  {t("topup.tryAgain")}
                </Link>
              )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ResultBody({
  order,
  isPolling,
  attemptFailed,
  onRefresh,
}: {
  order: TopupOrder;
  isPolling: boolean;
  attemptFailed: boolean;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();

  if (order.status === "paid") {
    return (
      <>
        <CheckCircle2 className="mx-auto size-12 text-emerald-600" />
        <h1 className="mt-4 text-xl font-bold">{t("topup.paidTitle")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("topup.paidHint")}
        </p>
      </>
    );
  }

  // The gateway turned this attempt down (e.g. the card), but the order's
  // link is still open — offer another try on the same payment page.
  if (order.status === "pending" && attemptFailed && !isPolling) {
    return (
      <>
        <XCircle className="mx-auto size-12 text-muted-foreground" />
        <h1 className="mt-4 text-xl font-bold">
          {t("topup.attemptFailedTitle")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("topup.attemptFailedHint")}
        </p>
        {order.checkoutUrl && (
          <a
            href={order.checkoutUrl}
            className={cn(buttonVariants({ variant: "outline" }), "mt-4 h-9")}
          >
            <ExternalLink className="size-4" />
            {t("topup.reopenCheckout")}
          </a>
        )}
      </>
    );
  }

  if (order.status === "pending") {
    return (
      <>
        {isPolling ? (
          <Loader2 className="mx-auto size-12 animate-spin text-primary" />
        ) : (
          <Clock className="mx-auto size-12 text-amber-600" />
        )}
        <h1 className="mt-4 text-xl font-bold">{t("topup.pendingTitle")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {isPolling ? t("topup.pendingHint") : t("topup.pendingSlowHint")}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {order.checkoutUrl && (
            <a
              href={order.checkoutUrl}
              className={cn(buttonVariants({ variant: "outline" }), "h-9")}
            >
              <ExternalLink className="size-4" />
              {t("topup.reopenCheckout")}
            </a>
          )}
          {!isPolling && (
            <button
              type="button"
              onClick={onRefresh}
              className={cn(buttonVariants({ variant: "outline" }), "h-9")}
            >
              <RotateCcw className="size-4" />
              {t("topup.refresh")}
            </button>
          )}
        </div>
      </>
    );
  }

  const message = {
    cancelled: t("topup.cancelledTitle"),
    expired: t("topup.expiredTitle"),
    failed: t("topup.failedTitle"),
  }[order.status];
  return (
    <>
      <XCircle className="mx-auto size-12 text-muted-foreground" />
      <h1 className="mt-4 text-xl font-bold">{message}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("topup.notChargedHint")}
      </p>
    </>
  );
}
