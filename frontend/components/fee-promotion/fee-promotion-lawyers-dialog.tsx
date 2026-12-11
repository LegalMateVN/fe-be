"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import Link from "next/link";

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
import * as feePromotionService from "@/services/fee-promotion.service";
import { useAuthStore } from "@/store/auth-store";
import type { FeePromotion, FeePromotionMember } from "@/types/fee-promotion";

// Who is in a fee programme (accountant-voucher.md § B8 L2), with how many
// consultations each was hired for at its fee.
export function FeePromotionLawyersDialog({
  promotion,
  onClose,
}: {
  promotion: FeePromotion;
  onClose: () => void;
}) {
  const { t, locale } = useTranslation();
  // The accountant has no lawyer pages to go to.
  const isAdmin = useAuthStore((state) => state.user?.role) === "admin";
  const { items, meta, page, limit, setPage, isLoading, error } =
    usePaginatedQuery<FeePromotionMember>({
      queryFn: (params) =>
        feePromotionService.getFeePromotionLawyers(promotion.id, params),
      deps: [promotion.id],
    });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl" data-testid="fee-promotion-lawyers">
        <DialogHeader>
          <DialogTitle>
            {interpolate(t("feePromotions.lawyersTitle"), {
              name: promotion.name,
            })}
          </DialogTitle>
          <DialogDescription>
            {interpolate(t("feePromotions.usage"), {
              members: promotion.memberCount,
              used: promotion.usedCount,
            })}
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <p
            className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            role="alert"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {getApiErrorMessage(error) || t("feePromotions.loadError")}
          </p>
        ) : isLoading && items.length === 0 ? (
          <div className="flex justify-center py-10">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {t("feePromotions.lawyersEmpty")}
          </p>
        ) : (
          <div className="max-h-[60vh] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("feePromotions.colLawyer")}</TableHead>
                  <TableHead>{t("feePromotions.colJoined")}</TableHead>
                  <TableHead className="text-right">
                    {t("feePromotions.colUsed")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((member) => (
                  <TableRow key={member.lawyerProfileId}>
                    <TableCell className="max-w-72">
                      {isAdmin ? (
                        <Link
                          href={`/admin/lawyers/${member.lawyerProfileId}`}
                          className="block truncate text-sm font-medium hover:underline"
                        >
                          {member.name}
                        </Link>
                      ) : (
                        <span className="block truncate text-sm font-medium">
                          {member.name}
                        </span>
                      )}
                      <span className="block truncate text-xs text-muted-foreground">
                        {member.email}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      {formatDateTime(member.joinedAt, locale)}
                      {!member.notified && (
                        <span className="block">
                          {t("feePromotions.notNotified")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right text-sm">
                      {member.usedCount}
                      {promotion.maxConsultationsPerLawyer !== null &&
                        ` / ${promotion.maxConsultationsPerLawyer}`}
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
