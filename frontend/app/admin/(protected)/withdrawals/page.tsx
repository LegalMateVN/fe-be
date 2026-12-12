"use client";

import {
  AlertCircle,
  Banknote,
  Check,
  Layers,
  Loader2,
  Send,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { ExportExcelButton } from "@/components/export/export-excel-button";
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
import { FilterSelect } from "@/components/ui/filter-select";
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
import { Textarea } from "@/components/ui/textarea";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useExcelExport } from "@/hooks/use-excel-export";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { BulkPayoutDialog } from "@/components/wallet/bulk-payout-dialog";
import { ManualBatchDialog } from "@/components/wallet/manual-batch-dialog";
import { BankLogo } from "@/components/wallet/payment-logo";
import { PayoutStatementButton } from "@/components/wallet/payout-statement-button";
import { WithdrawalTimelineButton } from "@/components/wallet/withdrawal-timeline-button";
import { getApiErrorMessage, logStoreError } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { withdrawalsReport } from "@/lib/excel-reports/withdrawals";
import { formatDateTime } from "@/lib/lawyer";
import {
  bankLabel,
  MAX_PAYOUT_BATCH_SIZE,
  WITHDRAWAL_STATUS_BADGE,
  WITHDRAWAL_STATUS_LABEL,
} from "@/lib/withdrawal";
import * as withdrawalService from "@/services/withdrawal.service";
import { useAuthStore } from "@/store/auth-store";
import type { AdminWithdrawal, WithdrawalStatus } from "@/types/withdrawal";

type StatusFilter = "all" | WithdrawalStatus;
type Decision = {
  request: AdminWithdrawal;
  action: "pay" | "reject" | "payout";
} | null;

// The payout queue (phase2-data-model.md §6). The transfer itself happens
// at the bank; this screen records it — paying takes the money out of
// ESCROW for good, refusing puts it straight back in the owner's wallet.
// Only the accountant pays or refuses; the admin follows the same queue.
//
// The accountant can also tick waiting requests and pay them all through
// PayOS at once (accountant-voucher.md § A4.1), or take them into a batch
// paid by hand at the bank (§ A4.2); the ticks live on this page only and
// are cleared whenever the list changes under them.
export default function AdminWithdrawalsPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("adminWithdrawals.title")} · LegalMateVN`);
  const canPay = useAuthStore((state) => state.user?.role) === "accountant";

  const [status, setStatus] = useState<StatusFilter>("pending");
  const [decision, setDecision] = useState<Decision>(null);
  const exportExcel = useExcelExport();
  // Whether this deployment can hand transfers to PayOS at all; without
  // the keys the queue works exactly as it did before (§3.3).
  const [payoutsAvailable, setPayoutsAvailable] = useState(false);

  useEffect(() => {
    withdrawalService
      .getPayoutStatus()
      .then(setPayoutsAvailable)
      .catch((err) => logStoreError("payout status", err));
  }, []);

  const { items, meta, page, limit, setPage, isLoading, error, refetch } =
    usePaginatedQuery<AdminWithdrawal>({
      queryFn: (params) =>
        withdrawalService.getAdminWithdrawals({
          ...params,
          ...(status === "all" ? {} : { status }),
        }),
      deps: [status],
    });

  // Ticked requests, by id. Only those still on screen and still waiting
  // count (`selected`); another page, another filter or a sent batch
  // starts over.
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkIds, setBulkIds] = useState<number[] | null>(null);
  const [manualBatch, setManualBatch] = useState<AdminWithdrawal[] | null>(
    null,
  );

  const selected = useMemo(
    () =>
      items.filter(
        (request) =>
          selectedIds.includes(request.id) && request.status === "pending",
      ),
    [items, selectedIds],
  );
  const selectedTotal = selected.reduce(
    (sum, request) => sum + request.amount + request.feeAmount,
    0,
  );
  const pendingOnPage = items.filter((request) => request.status === "pending");
  const atLimit = selected.length >= MAX_PAYOUT_BATCH_SIZE;

  const toggle = (id: number) => {
    const ids = selected.map((request) => request.id);
    setSelectedIds(
      ids.includes(id)
        ? ids.filter((other) => other !== id)
        : ids.length >= MAX_PAYOUT_BATCH_SIZE
          ? ids
          : [...ids, id],
    );
  };
  const isSelected = (id: number) =>
    selected.some((request) => request.id === id);
  const selectAllPending = () =>
    setSelectedIds(
      pendingOnPage
        .slice(0, MAX_PAYOUT_BATCH_SIZE)
        .map((request) => request.id),
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("adminWithdrawals.title")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t(
              canPay
                ? "adminWithdrawals.subtitle"
                : "adminWithdrawals.subtitleViewOnly",
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <FilterSelect
            label={t("common.statusLabel")}
            value={status}
            onValueChange={(value) => {
              setSelectedIds([]);
              setStatus(value as StatusFilter);
            }}
            options={[
              { value: "pending", label: t("withdrawal.statusPending") },
              { value: "processing", label: t("withdrawal.statusProcessing") },
              { value: "paid", label: t("withdrawal.statusPaid") },
              { value: "rejected", label: t("withdrawal.statusRejected") },
              { value: "cancelled", label: t("withdrawal.statusCancelled") },
              { value: "all", label: t("common.all") },
            ]}
          />
          <ExportExcelButton
            onExport={async () =>
              exportExcel(await withdrawalsReport(t, status))
            }
          />
          <Link
            href="/admin/withdrawals/batches"
            className={buttonVariants({ variant: "outline" })}
          >
            <Layers className="size-4" />
            {t("adminWithdrawals.batchesLink")}
          </Link>
        </div>
      </div>

      {canPay && pendingOnPage.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Button
            variant="outline"
            className="h-8 text-xs"
            onClick={selectAllPending}
            data-testid="select-all-pending"
          >
            <Check className="size-3.5" />
            {t("adminWithdrawals.selectAllPending")}
          </Button>
          {pendingOnPage.length > MAX_PAYOUT_BATCH_SIZE && (
            <span className="text-xs text-muted-foreground">
              {interpolate(t("adminWithdrawals.selectionLimit"), {
                max: MAX_PAYOUT_BATCH_SIZE,
              })}
            </span>
          )}
        </div>
      )}

      {error ? (
        <p
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          role="alert"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {getApiErrorMessage(error) ?? t("adminWithdrawals.loadError")}
        </p>
      ) : null}

      <div className="rounded-lg border bg-card shadow-sm">
        {isLoading && items.length === 0 ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("adminWithdrawals.empty")}
          </p>
        ) : (
          <Table data-testid="withdrawal-queue">
            <TableHeader>
              <TableRow>
                {canPay && <TableHead className="w-10" />}
                <TableHead>{t("adminWithdrawals.requestedBy")}</TableHead>
                <TableHead>{t("adminWithdrawals.amount")}</TableHead>
                <TableHead>{t("adminWithdrawals.bank")}</TableHead>
                <TableHead>{t("common.statusLabel")}</TableHead>
                <TableHead className="text-right">
                  {t("common.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((request) => (
                <TableRow
                  key={request.id}
                  data-state={
                    isSelected(request.id) ? "selected" : undefined
                  }
                >
                  {canPay && (
                    <TableCell className="w-10">
                      {request.status === "pending" && (
                        <input
                          type="checkbox"
                          className="size-4 cursor-pointer accent-primary"
                          checked={isSelected(request.id)}
                          disabled={
                            atLimit && !isSelected(request.id)
                          }
                          onChange={() => toggle(request.id)}
                          aria-label={interpolate(
                            t("adminWithdrawals.selectRow"),
                            { code: request.code },
                          )}
                          data-testid={`select-${request.id}`}
                        />
                      )}
                    </TableCell>
                  )}
                  <TableCell>
                    <span className="block text-sm font-medium">
                      {request.userName}
                    </span>
                    <span className="block font-mono text-xs text-muted-foreground">
                      {request.code}
                    </span>
                    <span className="block max-w-56 truncate text-xs text-muted-foreground">
                      {request.userEmail}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {formatDateTime(request.createdAt, locale)}
                    </span>
                  </TableCell>
                  <TableCell className="font-medium">
                    {formatVnd(request.amount, locale)}
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      <BankLogo
                        bankCode={request.bankSnapshot.bankCode}
                        bankName={request.bankSnapshot.bankName}
                      />
                      <span className="text-sm">
                        {bankLabel(
                          request.bankSnapshot.bankCode,
                          request.bankSnapshot.bankName,
                        )}
                      </span>
                    </span>
                    {/* The full number and name: the accountant types them into
                        their banking app. */}
                    <span className="block text-xs text-muted-foreground">
                      {request.bankSnapshot.accountNumber} ·{" "}
                      {request.bankSnapshot.accountHolderName}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={WITHDRAWAL_STATUS_BADGE[request.status]}
                    >
                      {t(WITHDRAWAL_STATUS_LABEL[request.status])}
                    </Badge>
                    {request.payoutReference && (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {request.payoutReference}
                      </span>
                    )}
                    {/* Why PayOS could not pay it: nearly always a wrong
                        account number, so the admin reads it and decides. */}
                    {request.status === "pending" && request.payoutError && (
                      <span
                        data-testid="payout-error"
                        className="mt-1 block max-w-56 text-xs text-destructive"
                      >
                        {request.payoutError}
                      </span>
                    )}
                    {request.status === "processing" && request.payoutState && (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {request.payoutState}
                      </span>
                    )}
                    {request.payoutBatchId && request.payoutBatchCode && (
                      <Link
                        href={`/admin/withdrawals/batches/${request.payoutBatchId}`}
                        className="mt-1 block text-xs text-primary underline-offset-4 hover:underline"
                      >
                        {interpolate(t("adminWithdrawals.batchLabel"), {
                          code: request.payoutBatchCode,
                        })}
                      </Link>
                    )}
                  </TableCell>
                  {/* The buttons wrap rather than push the table wider than
                      the screen once the checkboxes take their column. */}
                  <TableCell className="text-right">
                    <span className="flex flex-wrap items-center justify-end gap-2">
                    {canPay && request.status === "pending" && (
                      <>
                        {payoutsAvailable && request.payoutSupported && (
                          <Button
                            className="h-8 text-xs"
                            data-testid="payout-button"
                            onClick={() =>
                              setDecision({ request, action: "payout" })
                            }
                          >
                            <Send className="size-3.5" />
                            {t("adminWithdrawals.payoutButton")}
                          </Button>
                        )}
                        <Button
                          variant={payoutsAvailable ? "outline" : "default"}
                          className="h-8 text-xs"
                          onClick={() =>
                            setDecision({ request, action: "pay" })
                          }
                        >
                          <Check className="size-3.5" />
                          {t("adminWithdrawals.payButton")}
                        </Button>
                        <Button
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() =>
                            setDecision({ request, action: "reject" })
                          }
                        >
                          <X className="size-3.5" />
                          {t("adminWithdrawals.rejectButton")}
                        </Button>
                      </>
                    )}
                    <PayoutStatementButton
                      compact
                      target={{ withdrawalId: request.id }}
                      code={request.code}
                      label={t("adminWithdrawals.statementButton")}
                    />
                    <WithdrawalTimelineButton request={request} />
                    </span>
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
          onPageChange={(next) => {
            setSelectedIds([]);
            setPage(next);
          }}
        />
      )}

      {canPay && selected.length > 0 && (
        // Above the pagination, stuck to the bottom of the screen while the
        // accountant scrolls the queue.
        <div
          className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3 shadow-lg"
          data-testid="selection-bar"
        >
          <span className="text-sm font-medium">
            {interpolate(t("adminWithdrawals.selectedSummary"), {
              count: selected.length,
              amount: formatVnd(selectedTotal, locale),
            })}
          </span>
          <span className="flex flex-wrap items-center gap-2">
            {!payoutsAvailable && (
              <span className="text-xs text-muted-foreground">
                {t("adminWithdrawals.payosUnavailable")}
              </span>
            )}
            <Button variant="outline" onClick={() => setSelectedIds([])}>
              {t("adminWithdrawals.clearSelection")}
            </Button>
            <Button
              variant="outline"
              onClick={() => setManualBatch(selected)}
              data-testid="pay-manual-batch"
            >
              <Layers className="size-4" />
              {t("adminWithdrawals.payManualBatch")}
            </Button>
            <Button
              disabled={!payoutsAvailable}
              onClick={() => setBulkIds(selected.map((request) => request.id))}
              data-testid="pay-all-payos"
            >
              <Send className="size-4" />
              {t("adminWithdrawals.payAllPayos")}
            </Button>
          </span>
        </div>
      )}

      <BulkPayoutDialog
        key={bulkIds ? `bulk-${bulkIds.join(",")}` : "bulk-closed"}
        ids={bulkIds}
        onClose={() => setBulkIds(null)}
        onSent={() => {
          setSelectedIds([]);
          void refetch();
        }}
      />

      <ManualBatchDialog
        key={
          manualBatch
            ? `manual-${manualBatch.map((request) => request.id).join(",")}`
            : "manual-closed"
        }
        requests={manualBatch}
        onClose={() => setManualBatch(null)}
        onCreated={() => {
          setSelectedIds([]);
          void refetch();
        }}
      />

      <DecisionDialog
        key={
          decision
            ? `${decision.action}-${decision.request.id}`
            : "decision-closed"
        }
        decision={decision}
        onClose={() => setDecision(null)}
        onDone={() => void refetch()}
      />
    </div>
  );
}

// Paying asks for the bank's reference so the payout can be traced on a
// statement; refusing asks for a reason, which the owner reads.
function DecisionDialog({
  decision,
  onClose,
  onDone,
}: {
  decision: Decision;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t, locale } = useTranslation();
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isPay = decision?.action === "pay";
  const isPayout = decision?.action === "payout";
  // The payout only needs confirming: PayOS decides the reference, and the
  // owner is told what happened either way.
  const isValid = isPayout
    ? true
    : isPay
      ? reference.trim().length > 0
      : note.trim().length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decision || !isValid) return;
    setError(null);
    setIsSaving(true);
    try {
      if (isPayout) {
        await withdrawalService.sendWithdrawalPayout(decision.request.id);
      } else if (isPay) {
        await withdrawalService.payWithdrawal(
          decision.request.id,
          reference.trim(),
          note.trim() || undefined,
        );
      } else {
        await withdrawalService.rejectWithdrawal(
          decision.request.id,
          note.trim(),
        );
      }
      onDone();
      onClose();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("adminWithdrawals.saveError"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={decision !== null}
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>
              {t(
                isPayout
                  ? "adminWithdrawals.payoutTitle"
                  : isPay
                    ? "adminWithdrawals.payTitle"
                    : "adminWithdrawals.rejectTitle",
              )}
            </DialogTitle>
            <DialogDescription>
              {decision &&
                `${decision.request.userName} · ${formatVnd(
                  decision.request.amount,
                  locale,
                )} · ${decision.request.bankSnapshot.accountNumber}`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {isPayout && (
              <p className="text-sm text-muted-foreground">
                {t("adminWithdrawals.payoutHint")}
              </p>
            )}
            {isPay && (
              <div className="space-y-2">
                <Label htmlFor="payout-reference">
                  {t("adminWithdrawals.referenceLabel")}
                </Label>
                <Input
                  id="payout-reference"
                  autoComplete="off"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  maxLength={255}
                />
                <p className="text-xs text-muted-foreground">
                  {t("adminWithdrawals.payHint")}
                </p>
              </div>
            )}
            {!isPayout && (
              <div className="space-y-2">
                <Label htmlFor="admin-note">
                  {t(
                    isPay
                      ? "adminWithdrawals.noteOptionalLabel"
                      : "adminWithdrawals.reasonLabel",
                  )}
                </Label>
                <Textarea
                  id="admin-note"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={1000}
                />
              </div>
            )}
            {error && (
              <p
                className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                role="alert"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                {error}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!isValid || isSaving}>
              {isSaving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : isPayout ? (
                <Send className="size-4" />
              ) : (
                <Banknote className="size-4" />
              )}
              {t(
                isPayout
                  ? "adminWithdrawals.payoutButton"
                  : isPay
                    ? "adminWithdrawals.payButton"
                    : "adminWithdrawals.rejectButton",
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
