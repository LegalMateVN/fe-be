"use client";

import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  X,
} from "lucide-react";
import { useState } from "react";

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
import { BankLogo } from "@/components/wallet/payment-logo";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { downloadTransferSheet } from "@/lib/excel-reports/payout-batch-transfer";
import { interpolate } from "@/lib/i18n/translations";
import { bankLabel } from "@/lib/withdrawal";
import { cn } from "@/lib/utils";
import * as withdrawalService from "@/services/withdrawal.service";
import type {
  AdminWithdrawal,
  ManualBatchLine,
  PayoutBatchDetail,
} from "@/types/withdrawal";

type Outcome = ManualBatchLine["outcome"];
interface Decision {
  outcome: Outcome | null;
  reference: string;
  reason: string;
}
const EMPTY: Decision = { outcome: null, reference: "", reason: "" };

// The accountant's side of an open batch paid by hand (accountant-voucher.md
// § A4.2): the lines still to transfer, each with its VietQR code, the
// Excel file for a bulk transfer, and for each line "transferred" (with
// the bank's reference, or one for the whole batch) or "failed" (with the
// reason). Lines are settled a few at a time if need be; the batch closes
// itself once none is left. "Cancel batch" only while nothing is settled.
export function ManualBatchPanel({
  batch,
  onChange,
}: {
  batch: PayoutBatchDetail;
  onChange: (batch: PayoutBatchDetail) => void;
}) {
  const { t, locale } = useTranslation();
  const [decisions, setDecisions] = useState<Record<number, Decision>>({});
  const [commonReference, setCommonReference] = useState(
    batch.bankReference ?? "",
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const waiting = batch.items.filter((item) => item.status === "processing");
  const untouched = batch.items.every((item) => item.status === "processing");
  const qrFor = new Map(batch.qrCodes.map((qr) => [qr.withdrawalId, qr.svg]));

  const decisionOf = (id: number) => decisions[id] ?? EMPTY;
  const setDecision = (id: number, change: Partial<Decision>) =>
    setDecisions((current) => ({
      ...current,
      [id]: { ...(current[id] ?? EMPTY), ...change },
    }));

  const lines = waiting.flatMap((item): ManualBatchLine[] => {
    const decision = decisionOf(item.id);
    if (decision.outcome === "paid") {
      return [
        {
          id: item.id,
          outcome: "paid" as const,
          ...(decision.reference.trim()
            ? { bankReference: decision.reference.trim() }
            : {}),
        },
      ];
    }
    if (decision.outcome === "failed") {
      return [
        { id: item.id, outcome: "failed" as const, reason: decision.reason },
      ];
    }
    return [];
  });
  // What the backend would refuse, caught before asking it.
  const incomplete = lines.some((line) =>
    line.outcome === "paid"
      ? !line.bankReference && !commonReference.trim()
      : !line.reason?.trim(),
  );
  const canConfirm = lines.length > 0 && !incomplete && !isSaving;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setError(null);
    setNotice(null);
    setIsSaving(true);
    try {
      const updated = await withdrawalService.confirmManualBatch(batch.id, {
        ...(commonReference.trim()
          ? { bankReference: commonReference.trim() }
          : {}),
        lines,
      });
      setDecisions({});
      setNotice(
        interpolate(t("manualBatch.confirmed"), { count: lines.length }),
      );
      onChange(updated);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("manualBatch.confirmError"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = async () => {
    setError(null);
    setIsSaving(true);
    try {
      onChange(await withdrawalService.cancelManualBatch(batch.id));
      setConfirmCancel(false);
    } catch (err: unknown) {
      setConfirmCancel(false);
      setError(getApiErrorMessage(err) || t("manualBatch.cancelError"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="space-y-4" data-testid="manual-batch-panel">
      <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm">
        <p>{t("manualBatch.steps")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => void downloadTransferSheet(t, batch)}
            disabled={waiting.length === 0}
            data-testid="manual-batch-excel"
          >
            <FileSpreadsheet className="size-4" />
            {t("manualBatch.excel")}
          </Button>
          {untouched && (
            <Button
              variant="destructive"
              onClick={() => setConfirmCancel(true)}
              disabled={isSaving}
              data-testid="manual-batch-cancel"
            >
              <X className="size-4" />
              {t("manualBatch.cancel")}
            </Button>
          )}
        </div>
      </div>

      <div className="max-w-md space-y-1">
        <Label htmlFor="common-reference">
          {t("manualBatch.commonReference")}
        </Label>
        <Input
          id="common-reference"
          value={commonReference}
          onChange={(event) => setCommonReference(event.target.value)}
          maxLength={255}
          placeholder="FT2634…"
        />
        <p className="text-xs text-muted-foreground">
          {t("manualBatch.commonReferenceHint")}
        </p>
      </div>

      <h2 className="text-lg font-semibold">
        {interpolate(t("manualBatch.waiting"), { count: waiting.length })}
      </h2>

      <ul className="grid gap-3 lg:grid-cols-2" data-testid="manual-batch-lines">
        {waiting.map((item) => (
          <LineCard
            key={item.id}
            item={item}
            qrSvg={qrFor.get(item.id) ?? null}
            decision={decisionOf(item.id)}
            onChange={(change) => setDecision(item.id, change)}
            amount={formatVnd(item.amount, locale)}
          />
        ))}
      </ul>

      {(error || notice) && (
        <p
          className={cn(
            "flex items-start gap-2 rounded-md border p-3 text-sm",
            error
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
          )}
          role={error ? "alert" : "status"}
        >
          {error ? (
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          )}
          {error ?? notice}
        </p>
      )}

      {waiting.length > 0 && (
        <div className="sticky bottom-4 z-10 flex justify-end rounded-lg border bg-card p-3 shadow-lg">
          <Button
            onClick={handleConfirm}
            disabled={!canConfirm}
            data-testid="manual-batch-confirm"
          >
            {isSaving ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Check className="size-4" />
            )}
            {interpolate(t("manualBatch.confirm"), { count: lines.length })}
          </Button>
        </div>
      )}

      <Dialog
        open={confirmCancel}
        onOpenChange={(open) => !open && !isSaving && setConfirmCancel(false)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {interpolate(t("manualBatch.cancelTitle"), { code: batch.code })}
            </DialogTitle>
            <DialogDescription>{t("manualBatch.cancelBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmCancel(false)}
              disabled={isSaving}
            >
              {t("manualBatch.keep")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancel}
              disabled={isSaving}
              data-testid="manual-batch-cancel-confirm"
            >
              {isSaving && <Loader2 className="size-4 animate-spin" />}
              {t("manualBatch.cancel")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function LineCard({
  item,
  qrSvg,
  decision,
  onChange,
  amount,
}: {
  item: AdminWithdrawal;
  qrSvg: string | null;
  decision: Decision;
  onChange: (change: Partial<Decision>) => void;
  amount: string;
}) {
  const { t } = useTranslation();
  const toggle = (outcome: Outcome) =>
    onChange({ outcome: decision.outcome === outcome ? null : outcome });

  return (
    <li
      className="flex gap-4 rounded-lg border bg-card p-4"
      data-testid="manual-batch-line"
      data-code={item.code}
    >
      <div className="w-28 shrink-0 sm:w-32">
        {qrSvg ? (
          // The SVG comes from our own backend; as an image it cannot run
          // anything whatever it holds.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`data:image/svg+xml;utf8,${encodeURIComponent(qrSvg)}`}
            alt={`VietQR ${item.code}`}
            className="aspect-square w-full rounded border bg-white"
            data-testid="manual-batch-qr"
          />
        ) : (
          <p className="text-xs text-muted-foreground">
            {t("manualBatch.noQr")}
          </p>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-2 text-sm">
        <div>
          <span className="block font-medium">{item.userName}</span>
          <span className="block font-mono text-xs text-muted-foreground">
            {item.code}
          </span>
        </div>
        <p className="text-lg font-semibold">{amount}</p>
        <div className="space-y-0.5">
          <span className="flex items-center gap-2">
            <BankLogo
              bankCode={item.bankSnapshot.bankCode}
              bankName={item.bankSnapshot.bankName}
            />
            {bankLabel(item.bankSnapshot.bankCode, item.bankSnapshot.bankName)}
          </span>
          <span className="block font-mono">
            {item.bankSnapshot.accountNumber}
          </span>
          <span className="block text-xs text-muted-foreground">
            {item.bankSnapshot.accountHolderName}
          </span>
          <span className="block font-mono text-xs">{item.transferNote}</span>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <Button
            type="button"
            variant={decision.outcome === "paid" ? "default" : "outline"}
            className="h-8 text-xs"
            onClick={() => toggle("paid")}
            aria-pressed={decision.outcome === "paid"}
            data-testid="line-mark-paid"
          >
            <Check className="size-3.5" />
            {t("manualBatch.markPaid")}
          </Button>
          <Button
            type="button"
            variant={decision.outcome === "failed" ? "destructive" : "outline"}
            className="h-8 text-xs"
            onClick={() => toggle("failed")}
            aria-pressed={decision.outcome === "failed"}
            data-testid="line-mark-failed"
          >
            <X className="size-3.5" />
            {t("manualBatch.markFailed")}
          </Button>
        </div>
        {decision.outcome === "paid" && (
          <Input
            value={decision.reference}
            onChange={(event) => onChange({ reference: event.target.value })}
            placeholder={t("manualBatch.lineReference")}
            aria-label={t("manualBatch.lineReference")}
            maxLength={255}
            data-testid="line-reference"
          />
        )}
        {decision.outcome === "failed" && (
          <Input
            value={decision.reason}
            onChange={(event) => onChange({ reason: event.target.value })}
            placeholder={t("manualBatch.lineReason")}
            aria-label={t("manualBatch.lineReason")}
            maxLength={1000}
            data-testid="line-reason"
          />
        )}
      </div>
    </li>
  );
}
