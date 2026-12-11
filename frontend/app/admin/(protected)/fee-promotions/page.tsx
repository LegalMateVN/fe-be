"use client";

import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  Square,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";

import { FeePromotionForm } from "@/components/fee-promotion/fee-promotion-form";
import { FeePromotionLawyersDialog } from "@/components/fee-promotion/fee-promotion-lawyers-dialog";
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
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { WITHDRAWAL_STATUS_BADGE } from "@/lib/withdrawal";
import * as feePromotionService from "@/services/fee-promotion.service";
import { getPlatformSettings } from "@/services/platform-settings.service";
import { useAuthStore } from "@/store/auth-store";
import type {
  CreatedFeePromotion,
  FeePromotion,
  FeePromotionStatus,
} from "@/types/fee-promotion";

type StatusFilter = "all" | FeePromotionStatus;

const STATUS_LABEL: Record<FeePromotionStatus, TranslationKey> = {
  running: "feePromotions.status.running",
  scheduled: "feePromotions.status.scheduled",
  ended: "feePromotions.status.ended",
};

const STATUS_BADGE: Record<FeePromotionStatus, string> = {
  running: WITHDRAWAL_STATUS_BADGE.paid,
  scheduled: WITHDRAWAL_STATUS_BADGE.pending,
  ended: WITHDRAWAL_STATUS_BADGE.cancelled,
};

// Fee programmes for lawyers (accountant-voucher.md § B8 L2): a lower
// platform fee for a group of lawyers for a while. The admin makes them
// and may end one early; the accountant follows along (they lower
// revenue). Not editable once made, so what lawyers were told holds.
export default function FeePromotionsPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("feePromotions.title")} · LegalMateVN`);
  const isAdmin = useAuthStore((state) => state.user?.role) === "admin";

  const [status, setStatus] = useState<StatusFilter>("all");
  const [version, setVersion] = useState(0);
  const [standard, setStandard] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<CreatedFeePromotion | null>(null);
  const [ending, setEnding] = useState<FeePromotion | null>(null);
  const [isEnding, setIsEnding] = useState(false);
  const [lawyersOf, setLawyersOf] = useState<FeePromotion | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    // Only the admin reads the settings; the hint is the form's.
    if (!isAdmin) return;
    getPlatformSettings()
      .then((settings) => setStandard(settings.platformFeePercent))
      .catch(() => setStandard(null));
  }, [isAdmin]);

  const { items, meta, page, limit, setPage, isLoading, error } =
    usePaginatedQuery<FeePromotion>({
      queryFn: (params) =>
        feePromotionService.getFeePromotions({
          ...params,
          ...(status === "all" ? {} : { status }),
        }),
      deps: [status, version],
    });

  const refresh = () => setVersion((value) => value + 1);

  const end = async () => {
    if (!ending) return;
    setActionError(null);
    setIsEnding(true);
    try {
      await feePromotionService.endFeePromotion(ending.id);
      setEnding(null);
      refresh();
    } catch (err: unknown) {
      setActionError(getApiErrorMessage(err) || t("feePromotions.actionError"));
      setEnding(null);
    } finally {
      setIsEnding(false);
    }
  };

  const audienceText = (promotion: FeePromotion) =>
    promotion.audience === "practice_areas"
      ? interpolate(t("feePromotions.audience.practiceAreas"), {
          areas: promotion.practiceAreas.map((area) => area.name).join(", "),
        })
      : t(
          promotion.audience === "all"
            ? "feePromotions.audience.all"
            : "feePromotions.audience.lawyers",
        );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("feePromotions.title")}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            {t("feePromotions.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <FilterSelect
            label={t("common.statusLabel")}
            value={status}
            onValueChange={(value) => setStatus(value as StatusFilter)}
            options={[
              { value: "all", label: t("common.all") },
              ...(Object.keys(STATUS_LABEL) as FeePromotionStatus[]).map(
                (value) => ({ value, label: t(STATUS_LABEL[value]) }),
              ),
            ]}
          />
          {isAdmin && (
            <Button
              onClick={() => {
                setCreated(null);
                setCreating(true);
              }}
              data-testid="fee-promotion-new"
            >
              <Plus className="size-4" />
              {t("feePromotions.create")}
            </Button>
          )}
        </div>
      </div>

      {created && (
        <div
          className="space-y-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-200"
          role="status"
          data-testid="fee-promotion-created"
        >
          <p className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="size-4 shrink-0" />
            {interpolate(t("feePromotions.created"), { name: created.name })}
          </p>
          {created.notFound.length > 0 && (
            <p className="text-amber-800 dark:text-amber-300">
              {interpolate(t("feePromotions.notFound"), {
                emails: created.notFound.join(", "),
              })}
            </p>
          )}
        </div>
      )}

      {(error || actionError) && (
        <p
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          role="alert"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {actionError ??
            getApiErrorMessage(error) ??
            t("feePromotions.loadError")}
        </p>
      )}

      <div className="rounded-lg border bg-card shadow-sm">
        {isLoading && items.length === 0 ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("feePromotions.empty")}
          </p>
        ) : (
          <Table data-testid="fee-promotions">
            <TableHeader>
              <TableRow>
                <TableHead>{t("feePromotions.colName")}</TableHead>
                <TableHead>{t("feePromotions.colFee")}</TableHead>
                <TableHead>{t("feePromotions.colAudience")}</TableHead>
                <TableHead>{t("feePromotions.colPeriod")}</TableHead>
                <TableHead>{t("feePromotions.colUsage")}</TableHead>
                <TableHead>{t("feePromotions.colStatus")}</TableHead>
                <TableHead className="text-right">
                  {t("common.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((promotion) => (
                <TableRow
                  key={promotion.id}
                  data-testid={`fee-promotion-${promotion.id}`}
                >
                  <TableCell className="max-w-64 whitespace-normal">
                    <span className="block text-sm font-medium">
                      {promotion.name}
                    </span>
                    {promotion.description && (
                      <span className="line-clamp-2 text-xs text-muted-foreground">
                        {promotion.description}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm font-semibold whitespace-nowrap">
                    {promotion.feePercent}%
                  </TableCell>
                  <TableCell className="max-w-56 whitespace-normal text-sm">
                    {audienceText(promotion)}
                    <span className="block text-xs text-muted-foreground">
                      {promotion.maxConsultationsPerLawyer === null
                        ? t("feePromotions.noLimit")
                        : interpolate(t("feePromotions.limit"), {
                            max: promotion.maxConsultationsPerLawyer,
                          })}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                    {formatDateTime(promotion.startsAt, locale)}
                    <br />
                    {formatDateTime(promotion.endedAt ?? promotion.endsAt, locale)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {interpolate(t("feePromotions.usage"), {
                      members: promotion.memberCount,
                      used: promotion.usedCount,
                    })}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={STATUS_BADGE[promotion.status]}
                    >
                      {t(STATUS_LABEL[promotion.status])}
                    </Badge>
                    {promotion.endedBy && (
                      <span className="mt-1 block max-w-44 text-xs text-muted-foreground">
                        {interpolate(t("feePromotions.endedBy"), {
                          name: promotion.endedBy.name,
                        })}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="flex flex-wrap justify-end gap-2">
                      <Button
                        variant="outline"
                        className="h-8 text-xs"
                        onClick={() => setLawyersOf(promotion)}
                        data-testid={`fee-promotion-lawyers-${promotion.id}`}
                      >
                        <Users className="size-3.5" />
                        {t("feePromotions.lawyers")}
                      </Button>
                      {isAdmin && promotion.status !== "ended" && (
                        <Button
                          variant="outline"
                          className="h-8 text-xs text-destructive"
                          onClick={() => setEnding(promotion)}
                          data-testid={`fee-promotion-end-${promotion.id}`}
                        >
                          <Square className="size-3.5" />
                          {t("feePromotions.end")}
                        </Button>
                      )}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {meta && meta.total > limit && (
        <Pagination
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          limit={limit}
          onPageChange={setPage}
        />
      )}

      {creating && (
        <FeePromotionForm
          standardPercent={standard}
          onClose={() => setCreating(false)}
          onCreated={(result) => {
            setCreating(false);
            setCreated(result);
            refresh();
          }}
        />
      )}

      {lawyersOf && (
        <FeePromotionLawyersDialog
          promotion={lawyersOf}
          onClose={() => setLawyersOf(null)}
        />
      )}

      <Dialog
        open={ending !== null}
        onOpenChange={(open) => !open && !isEnding && setEnding(null)}
      >
        <DialogContent data-testid="fee-promotion-end-dialog">
          <DialogHeader>
            <DialogTitle>
              {ending &&
                interpolate(t("feePromotions.endTitle"), { name: ending.name })}
            </DialogTitle>
            <DialogDescription>
              {ending &&
                interpolate(t("feePromotions.endBody"), {
                  percent: ending.feePercent,
                })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEnding(null)}
              disabled={isEnding}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={end}
              disabled={isEnding}
              data-testid="fee-promotion-end-confirm"
            >
              {isEnding && <Loader2 className="size-4 animate-spin" />}
              {t("feePromotions.endConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
