"use client";

import { AlertCircle, Loader2, Send } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import {
  PAYOUT_OUTCOME_BADGE,
  PAYOUT_OUTCOME_LABEL,
  PAYOUT_SKIP_REASON_LABEL,
} from "@/lib/withdrawal";
import * as withdrawalService from "@/services/withdrawal.service";
import type {
  PayoutBatchPreview,
  PayoutBatchResult,
} from "@/types/withdrawal";

// "Pay all via PayOS" (accountant-voucher.md § A4.1): first what would be
// sent, what is left out and why, and whether the PayOS wallet covers it —
// asked of the backend, since the list on screen may be stale — then, once
// confirmed, how each request came out.
export function BulkPayoutDialog({
  ids,
  onClose,
  onSent,
}: {
  // Null while closed.
  ids: number[] | null;
  onClose: () => void;
  // The queue changed: refresh it and clear the selection.
  onSent: () => void;
}) {
  const { t, locale } = useTranslation();
  const [preview, setPreview] = useState<PayoutBatchPreview | null>(null);
  const [result, setResult] = useState<PayoutBatchResult | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ids) return;
    let cancelled = false;
    withdrawalService
      .previewPayouts(ids)
      .then((answer) => !cancelled && setPreview(answer))
      .catch(
        (err: unknown) =>
          !cancelled &&
          setError(getApiErrorMessage(err) || t("bulkPayout.previewError")),
      );
    return () => {
      cancelled = true;
    };
  }, [ids, t]);

  const vnd = (amount: number) => formatVnd(amount, locale);
  const canSend =
    preview !== null &&
    preview.eligible.length > 0 &&
    preview.balanceEnough &&
    !isSending;

  const handleSend = async () => {
    if (!ids || !canSend) return;
    setError(null);
    setIsSending(true);
    try {
      setResult(await withdrawalService.sendPayouts(ids));
      onSent();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("bulkPayout.sendError"));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Dialog
      open={ids !== null}
      // Not while the orders are going out: closing would hide the answer.
      onOpenChange={(open) => !open && !isSending && onClose()}
    >
      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-lg"
        data-testid="bulk-payout-dialog"
      >
        {result ? (
          <ResultView result={result} onClose={onClose} />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t("bulkPayout.title")}</DialogTitle>
              <DialogDescription>
                {preview
                  ? interpolate(t("bulkPayout.summary"), {
                      count: preview.eligible.length,
                      amount: vnd(preview.totalAmount),
                    })
                  : t("bulkPayout.checking")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2 text-sm">
              {!preview && !error && (
                <div className="flex justify-center py-6">
                  <Loader2 className="size-5 animate-spin text-primary" />
                </div>
              )}

              {preview && (
                <>
                  {preview.eligible.length > 0 && (
                    <ul
                      className="divide-y rounded-md border"
                      data-testid="bulk-payout-eligible"
                    >
                      {preview.eligible.map((request) => (
                        <li
                          key={request.id}
                          className="flex items-center justify-between gap-3 px-3 py-2"
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-medium">
                              {request.userName}
                            </span>
                            <span className="block font-mono text-xs text-muted-foreground">
                              {request.code}
                            </span>
                          </span>
                          <span className="shrink-0 font-medium">
                            {vnd(request.amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {preview.skipped.length > 0 && (
                    <div
                      className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
                      data-testid="bulk-payout-skipped"
                    >
                      <p className="font-medium">
                        {interpolate(t("bulkPayout.skippedTitle"), {
                          count: preview.skipped.length,
                        })}
                      </p>
                      <ul className="mt-1 space-y-0.5 text-xs">
                        {preview.skipped.map((skipped) => (
                          <li key={skipped.id}>
                            <span className="font-mono">{skipped.code}</span>
                            {skipped.request && ` · ${skipped.request.userName}`}
                            {" — "}
                            {t(PAYOUT_SKIP_REASON_LABEL[skipped.reason])}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {preview.eligible.length === 0 ? (
                    <p className="text-destructive">
                      {t("bulkPayout.nothingToSend")}
                    </p>
                  ) : preview.payosBalance === null ? (
                    <p className="text-muted-foreground">
                      {t("bulkPayout.balanceUnknown")}
                    </p>
                  ) : preview.balanceEnough ? (
                    <p className="text-muted-foreground">
                      {interpolate(t("bulkPayout.balance"), {
                        balance: vnd(preview.payosBalance),
                      })}
                    </p>
                  ) : (
                    <p className="text-destructive" role="alert">
                      {interpolate(t("bulkPayout.balanceTooLow"), {
                        balance: vnd(preview.payosBalance),
                        needed: vnd(preview.totalAmount),
                      })}
                    </p>
                  )}

                  {preview.eligible.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {t("bulkPayout.hint")}
                    </p>
                  )}
                </>
              )}

              {isSending && (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  {t("bulkPayout.sending")}
                </p>
              )}

              {error && (
                <p
                  className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-destructive"
                  role="alert"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  {error}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isSending}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="button"
                onClick={handleSend}
                disabled={!canSend}
                data-testid="bulk-payout-confirm"
              >
                {isSending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}
                {interpolate(t("bulkPayout.confirm"), {
                  count: preview?.eligible.length ?? 0,
                })}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ResultView({
  result,
  onClose,
}: {
  result: PayoutBatchResult;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const count = (outcome: string) =>
    result.results.filter((item) => item.outcome === outcome).length;

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {result.batch
            ? interpolate(t("bulkPayout.resultTitle"), {
                code: result.batch.code,
              })
            : t("bulkPayout.resultTitleNoBatch")}
        </DialogTitle>
        <DialogDescription data-testid="bulk-payout-result-summary">
          {interpolate(t("bulkPayout.resultSummary"), {
            paid: count("paid"),
            processing: count("processing"),
            refused: count("refused"),
            skipped: count("skipped"),
          })}
        </DialogDescription>
      </DialogHeader>

      <ul
        className="my-2 divide-y rounded-md border text-sm"
        data-testid="bulk-payout-results"
      >
        {result.results.map((item) => (
          <li key={item.id} className="flex items-start gap-3 px-3 py-2">
            <span className="min-w-0 flex-1">
              {item.request && (
                <span className="block truncate font-medium">
                  {item.request.userName}
                </span>
              )}
              <span className="block font-mono text-xs text-muted-foreground">
                {item.code}
              </span>
              {item.reason && (
                <span className="block text-xs text-destructive">
                  {item.reason}
                </span>
              )}
            </span>
            <Badge
              variant="outline"
              className={PAYOUT_OUTCOME_BADGE[item.outcome]}
            >
              {t(PAYOUT_OUTCOME_LABEL[item.outcome])}
            </Badge>
          </li>
        ))}
      </ul>

      {count("processing") > 0 && (
        <p className="text-xs text-muted-foreground">
          {t("bulkPayout.processingHint")}
        </p>
      )}

      <DialogFooter>
        {result.batch && result.batch.itemCount > 0 && (
          <Link
            href={`/admin/withdrawals/batches/${result.batch.id}`}
            className={buttonVariants({ variant: "outline" })}
          >
            {t("bulkPayout.viewBatch")}
          </Link>
        )}
        <Button type="button" onClick={onClose}>
          {t("common.close")}
        </Button>
      </DialogFooter>
    </>
  );
}
