"use client";

import { AlertCircle, Layers, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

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
import { PAYOUT_SKIP_REASON_LABEL } from "@/lib/withdrawal";
import * as withdrawalService from "@/services/withdrawal.service";
import type { AdminWithdrawal, ManualBatchResult } from "@/types/withdrawal";

// "Pay by hand as a batch" (accountant-voucher.md § A4.2): says what taking
// the ticked requests out of the queue means, then makes the batch and
// opens it. Should some have stopped waiting in the meantime, says which
// before opening it.
export function ManualBatchDialog({
  requests,
  onClose,
  onCreated,
}: {
  // Null while closed.
  requests: AdminWithdrawal[] | null;
  onClose: () => void;
  // The queue changed: refresh it and clear the selection.
  onCreated: () => void;
}) {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ManualBatchResult | null>(null);

  const total = (requests ?? []).reduce(
    (sum, request) => sum + request.amount + request.feeAmount,
    0,
  );
  const batchHref = (id: number) => `/admin/withdrawals/batches/${id}`;

  const handleCreate = async () => {
    if (!requests || isCreating) return;
    setError(null);
    setIsCreating(true);
    try {
      const created = await withdrawalService.createManualBatch(
        requests.map((request) => request.id),
      );
      onCreated();
      if (created.skipped.length === 0) {
        router.push(batchHref(created.batch.id));
        return;
      }
      setResult(created);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("manualBatch.createError"));
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Dialog
      open={requests !== null}
      onOpenChange={(open) => !open && !isCreating && onClose()}
    >
      <DialogContent className="sm:max-w-lg" data-testid="manual-batch-dialog">
        {result ? (
          <>
            <DialogHeader>
              <DialogTitle>
                {interpolate(t("manualBatch.skippedTitle"), {
                  code: result.batch.code,
                })}
              </DialogTitle>
              <DialogDescription>
                {interpolate(t("manualBatch.skippedBody"), {
                  count: result.skipped.length,
                })}
              </DialogDescription>
            </DialogHeader>
            <ul className="divide-y rounded-md border text-sm">
              {result.skipped.map((skipped) => (
                <li
                  key={skipped.id}
                  className="flex justify-between gap-3 px-3 py-2"
                >
                  <span className="font-mono text-xs">{skipped.code}</span>
                  <span className="text-xs text-muted-foreground">
                    {t(PAYOUT_SKIP_REASON_LABEL[skipped.reason])}
                  </span>
                </li>
              ))}
            </ul>
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>
                {t("common.close")}
              </Button>
              <Link
                href={batchHref(result.batch.id)}
                className={buttonVariants()}
              >
                {t("manualBatch.openBatch")}
              </Link>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t("manualBatch.dialogTitle")}</DialogTitle>
              <DialogDescription>
                {interpolate(t("manualBatch.dialogBody"), {
                  count: requests?.length ?? 0,
                  amount: formatVnd(total, locale),
                })}
              </DialogDescription>
            </DialogHeader>
            {error && (
              <p
                className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                role="alert"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                {error}
              </p>
            )}
            <DialogFooter>
              <Button
                variant="outline"
                onClick={onClose}
                disabled={isCreating}
              >
                {t("common.cancel")}
              </Button>
              <Button
                onClick={handleCreate}
                disabled={isCreating}
                data-testid="manual-batch-create"
              >
                {isCreating ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Layers className="size-4" />
                )}
                {t("manualBatch.create")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
