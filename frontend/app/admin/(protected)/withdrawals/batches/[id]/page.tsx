"use client";

import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ManualBatchPanel } from "@/components/wallet/manual-batch-panel";
import { BankLogo } from "@/components/wallet/payment-logo";
import { PayoutStatementButton } from "@/components/wallet/payout-statement-button";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import {
  bankLabel,
  PAYOUT_BATCH_STATUS_BADGE,
  PAYOUT_BATCH_STATUS_LABEL,
  PAYOUT_METHOD_LABEL,
  WITHDRAWAL_STATUS_BADGE,
  WITHDRAWAL_STATUS_LABEL,
} from "@/lib/withdrawal";
import * as withdrawalService from "@/services/withdrawal.service";
import { useAuthStore } from "@/store/auth-store";
import type { PayoutBatchDetail } from "@/types/withdrawal";

// One payout batch and its requests, with the statement the admin signs
// (accountant-voucher.md § A4.4). On an open batch paid by hand, the
// accountant also gets the transfers to make and settles them here
// (§ A4.2); the admin only follows.
export default function AdminPayoutBatchPage() {
  const { t, locale } = useTranslation();
  const canPay = useAuthStore((state) => state.user?.role) === "accountant";
  const { id } = useParams<{ id: string }>();
  const [batch, setBatch] = useState<PayoutBatchDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  useDocumentTitle(
    `${
      batch
        ? interpolate(t("payoutBatches.detailTitle"), { code: batch.code })
        : t("payoutBatches.title")
    } · LegalMateVN`,
  );

  useEffect(() => {
    let cancelled = false;
    withdrawalService
      .getPayoutBatch(Number(id))
      .then((answer) => !cancelled && setBatch(answer))
      .catch(
        (err: unknown) =>
          !cancelled &&
          setLoadError(getApiErrorMessage(err) || t("payoutBatches.loadError")),
      );
    return () => {
      cancelled = true;
    };
  }, [id, t]);

  return (
    <div className="space-y-5">
      <Link
        href="/admin/withdrawals/batches"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {t("payoutBatches.backToList")}
      </Link>

      {loadError && (
        <p
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          role="alert"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {loadError}
        </p>
      )}

      {!batch && !loadError && (
        <div className="flex justify-center py-12">
          <Loader2 className="size-5 animate-spin text-primary" />
        </div>
      )}

      {batch && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="font-mono text-2xl font-bold">{batch.code}</h1>
              <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Badge
                  variant="outline"
                  className={PAYOUT_BATCH_STATUS_BADGE[batch.status]}
                >
                  {t(PAYOUT_BATCH_STATUS_LABEL[batch.status])}
                </Badge>
                <span>{t(PAYOUT_METHOD_LABEL[batch.method])}</span>
                <span>·</span>
                <span>{formatDateTime(batch.createdAt, locale)}</span>
                <span>·</span>
                <span>{batch.createdByName}</span>
                {batch.bankReference && (
                  <>
                    <span>·</span>
                    <span className="font-mono">{batch.bankReference}</span>
                  </>
                )}
              </p>
            </div>
            <PayoutStatementButton
              target={{ batchId: batch.id }}
              code={batch.code}
              label={t("payoutBatches.printStatement")}
            />
          </div>

          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border bg-card p-4">
              <dt className="text-xs text-muted-foreground">
                {t("payoutBatches.colItems")}
              </dt>
              <dd className="mt-1 text-xl font-semibold">
                {batch.payoutCount}
              </dd>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <dt className="text-xs text-muted-foreground">
                {t("payoutBatches.colTotal")}
              </dt>
              <dd className="mt-1 text-xl font-semibold">
                {formatVnd(batch.payoutAmount, locale)}
              </dd>
            </div>
          </dl>
          {batch.payoutCount !== batch.itemCount && (
            <p
              className="-mt-2 text-xs text-muted-foreground"
              data-testid="payout-batch-created-with"
            >
              {interpolate(t("payoutBatches.createdWith"), {
                count: batch.itemCount,
                amount: formatVnd(batch.totalAmount, locale),
              })}
            </p>
          )}

          {canPay &&
            batch.method === "manual" &&
            batch.status === "open" && (
              <ManualBatchPanel
                batch={batch}
                onChange={setBatch}
              />
            )}

          <div>
            <h2 className="text-lg font-semibold">
              {t("payoutBatches.itemsTitle")}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("payoutBatches.itemsHint")}
            </p>
          </div>

          <div className="rounded-lg border bg-card shadow-sm">
            {batch.items.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted-foreground">
                {t("payoutBatches.noItems")}
              </p>
            ) : (
              <Table data-testid="payout-batch-items">
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("adminWithdrawals.requestedBy")}</TableHead>
                    <TableHead>{t("adminWithdrawals.amount")}</TableHead>
                    <TableHead>{t("adminWithdrawals.bank")}</TableHead>
                    <TableHead>{t("common.statusLabel")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {batch.items.map((request) => (
                    <TableRow key={request.id}>
                      <TableCell>
                        <span className="block text-sm font-medium">
                          {request.userName}
                        </span>
                        <span className="block font-mono text-xs text-muted-foreground">
                          {request.code}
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
                        {request.status === "pending" &&
                          request.payoutError && (
                            <span className="mt-1 block max-w-56 text-xs text-destructive">
                              {request.payoutError}
                            </span>
                          )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
