"use client";

import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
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
import { formatDateTime } from "@/lib/lawyer";
import {
  PAYOUT_BATCH_STATUS_BADGE,
  PAYOUT_BATCH_STATUS_LABEL,
  PAYOUT_METHOD_LABEL,
} from "@/lib/withdrawal";
import * as withdrawalService from "@/services/withdrawal.service";
import type { PayoutBatch } from "@/types/withdrawal";

// The payout batches (accountant-voucher.md § A4): withdrawals paid out
// together, newest first. Read-only for both roles; a batch is made from
// the withdrawal queue.
export default function AdminPayoutBatchesPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("payoutBatches.title")} · LegalMateVN`);

  const { items, meta, page, limit, setPage, isLoading, error } =
    usePaginatedQuery<PayoutBatch>({
      queryFn: (params) => withdrawalService.getPayoutBatches(params),
    });

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/admin/withdrawals"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          {t("payoutBatches.backToQueue")}
        </Link>
        <h1 className="mt-2 text-2xl font-bold">{t("payoutBatches.title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("payoutBatches.subtitle")}
        </p>
      </div>

      {error ? (
        <p
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          role="alert"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {getApiErrorMessage(error) ?? t("payoutBatches.loadError")}
        </p>
      ) : null}

      <div className="rounded-lg border bg-card shadow-sm">
        {isLoading && items.length === 0 ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("payoutBatches.empty")}
          </p>
        ) : (
          <Table data-testid="payout-batches">
            <TableHeader>
              <TableRow>
                <TableHead>{t("payoutBatches.colCode")}</TableHead>
                <TableHead>{t("payoutBatches.colMethod")}</TableHead>
                <TableHead className="text-right">
                  {t("payoutBatches.colItems")}
                </TableHead>
                <TableHead className="text-right">
                  {t("payoutBatches.colTotal")}
                </TableHead>
                <TableHead>{t("payoutBatches.colCreatedBy")}</TableHead>
                <TableHead>{t("common.statusLabel")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((batch) => (
                <TableRow key={batch.id}>
                  <TableCell>
                    <Link
                      href={`/admin/withdrawals/batches/${batch.id}`}
                      className="font-mono text-sm font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {batch.code}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {formatDateTime(batch.createdAt, locale)}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm">
                    {t(PAYOUT_METHOD_LABEL[batch.method])}
                  </TableCell>
                  <TableCell className="text-right">{batch.payoutCount}</TableCell>
                  <TableCell className="text-right font-medium">
                    {formatVnd(batch.payoutAmount, locale)}
                  </TableCell>
                  <TableCell className="text-sm">{batch.createdByName}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={PAYOUT_BATCH_STATUS_BADGE[batch.status]}
                    >
                      {t(PAYOUT_BATCH_STATUS_LABEL[batch.status])}
                    </Badge>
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
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
