"use client";

import { AlertCircle, Loader2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Pagination } from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { interpolate } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import {
  HOLDER_SOURCE_LABEL,
  HOLDER_STATUS_BADGE,
  HOLDER_STATUS_LABEL,
} from "@/lib/voucher";
import * as voucherService from "@/services/voucher.service";
import type { VoucherCampaign } from "@/types/promotion";
import type { CampaignVoucher } from "@/types/voucher";

// Who holds a campaign's voucher (accountant-voucher.md § B7), for the
// admin and the accountant: typed in or handed out, used or not.
export function CampaignVouchersDialog({
  campaign,
  onClose,
}: {
  campaign: VoucherCampaign;
  onClose: () => void;
}) {
  const { t, locale } = useTranslation();
  const { items, meta, page, limit, setPage, isLoading, error } =
    usePaginatedQuery<CampaignVoucher>({
      queryFn: (params) => voucherService.getCampaignVouchers(campaign.id, params),
      deps: [campaign.id],
    });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl" data-testid="holders-dialog">
        <DialogHeader>
          <DialogTitle>
            {interpolate(t("vouchers.holdersTitle"), { name: campaign.name })}
          </DialogTitle>
          <DialogDescription>
            {interpolate(t("vouchers.holdersCount"), {
              total: meta?.total ?? 0,
              used: campaign.usedCount,
            })}
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <p
            className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            role="alert"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {getApiErrorMessage(error) || t("vouchers.loadError")}
          </p>
        ) : isLoading && items.length === 0 ? (
          <div className="flex justify-center py-10">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {t("vouchers.holdersEmpty")}
          </p>
        ) : (
          <div className="max-h-[60vh] overflow-auto">
            <Table data-testid="holders">
              <TableHeader>
                <TableRow>
                  <TableHead>{t("vouchers.colClient")}</TableHead>
                  <TableHead>{t("vouchers.colSource")}</TableHead>
                  <TableHead>{t("vouchers.colReceivedAt")}</TableHead>
                  <TableHead>{t("common.statusLabel")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((voucher) => (
                  <TableRow key={voucher.id}>
                    <TableCell className="max-w-64">
                      <span className="block truncate text-sm font-medium">
                        {voucher.userName}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {voucher.userEmail}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">
                      {t(HOLDER_SOURCE_LABEL[voucher.source])}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      {formatDateTime(voucher.createdAt, locale)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={HOLDER_STATUS_BADGE[voucher.status]}>
                        {t(HOLDER_STATUS_LABEL[voucher.status])}
                      </Badge>
                      {voucher.usedAt && (
                        <span className="mt-1 block text-xs whitespace-nowrap text-muted-foreground">
                          {formatDateTime(voucher.usedAt, locale)}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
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
      </DialogContent>
    </Dialog>
  );
}
