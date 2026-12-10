"use client";

import { AlertCircle, Banknote, Check, Loader2, Send, X } from "lucide-react";
import { useEffect, useState } from "react";

import { ExportExcelButton } from "@/components/export/export-excel-button";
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
import { BankLogo } from "@/components/wallet/payment-logo";
import { getApiErrorMessage, logStoreError } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { withdrawalsReport } from "@/lib/excel-reports/withdrawals";
import { formatDateTime } from "@/lib/lawyer";
import {
  bankLabel,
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
            onValueChange={(value) => setStatus(value as StatusFilter)}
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
        </div>
      </div>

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
                <TableHead>{t("adminWithdrawals.requestedBy")}</TableHead>
                <TableHead>{t("adminWithdrawals.amount")}</TableHead>
                <TableHead>{t("adminWithdrawals.bank")}</TableHead>
                <TableHead>{t("common.statusLabel")}</TableHead>
                {canPay && (
                  <TableHead className="text-right">
                    {t("common.actions")}
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((request) => (
                <TableRow key={request.id}>
                  <TableCell>
                    <span className="block text-sm font-medium">
                      {request.userName}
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
                  </TableCell>
                  {canPay && (
                  <TableCell className="text-right whitespace-nowrap">
                    {request.status === "pending" && (
                      <span className="inline-flex gap-2">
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
                      </span>
                    )}
                  </TableCell>
                  )}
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

      <DecisionDialog
        key={decision ? `${decision.action}-${decision.request.id}` : "closed"}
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
