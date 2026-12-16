"use client";

import {
  AlertCircle,
  AlertTriangle,
  Check,
  Loader2,
  Pencil,
  PiggyBank,
  Plus,
  Send,
  Square,
  Ticket,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { VoucherCampaignForm } from "@/components/promotion/voucher-campaign-form";
import { CampaignVouchersDialog } from "@/components/voucher/campaign-vouchers-dialog";
import { GrantVouchersDialog } from "@/components/voucher/grant-vouchers-dialog";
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
import { useLiveRefresh } from "@/hooks/use-live-refresh";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import {
  APPLIES_TO_LABEL,
  CAMPAIGN_STATUS_BADGE,
  CAMPAIGN_STATUS_LABEL,
  discountLabel,
} from "@/lib/promotion";
import * as promotionService from "@/services/promotion.service";
import { useAuthStore } from "@/store/auth-store";
import type {
  PromotionFundSummary,
  VoucherCampaign,
  VoucherCampaignStatus,
} from "@/types/promotion";

type StatusFilter = "all" | VoucherCampaignStatus;
type Decision = {
  campaign: VoucherCampaign;
  action: "approve" | "reject" | "end";
} | null;

// Voucher campaigns (accountant-voucher.md § B4 steps 1–2, B7): the admin
// drafts, edits and submits them; the accountant approves the budget
// against the promotion fund's free part, refuses with a reason, or ends
// one early. Each sees the buttons of their own role only; the backend
// refuses the rest anyway.
export default function VoucherCampaignsPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("vouchers.title")} · LegalMateVN`);
  const role = useAuthStore((state) => state.user?.role);
  const isAdmin = role === "admin";
  const isAccountant = role === "accountant";
  const vnd = (amount: number) => formatVnd(amount, locale);

  const [status, setStatus] = useState<StatusFilter>("all");
  const [fund, setFund] = useState<PromotionFundSummary | null>(null);
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState<VoucherCampaign | "new" | null>(null);
  const [decision, setDecision] = useState<Decision>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  // V2: handing a running campaign's voucher out, and who holds one.
  const [granting, setGranting] = useState<VoucherCampaign | null>(null);
  const [holders, setHolders] = useState<VoucherCampaign | null>(null);

  const loadFund = () =>
    promotionService
      .getPromotionFund()
      .then(setFund)
      .catch(() => setFund(null));

  useEffect(() => {
    void loadFund();
  }, [version]);

  const { items, meta, page, limit, setPage, isLoading, error, refetch } =
    usePaginatedQuery<VoucherCampaign>({
      queryFn: (params) =>
        promotionService.getVoucherCampaigns({
          ...params,
          ...(status === "all" ? {} : { status }),
        }),
      deps: [status, version],
    });

  const refresh = () => setVersion((value) => value + 1);

  // What the other role just did shows without a reload: the accountant
  // sees Approve as soon as the admin submits, the admin sees the campaign
  // running or refused, and opening a notification while here reloads it.
  // Same page, no spinner.
  useLiveRefresh(() => {
    void refetch();
    void loadFund();
  });

  const submit = async (campaign: VoucherCampaign) => {
    setActionError(null);
    setBusyId(campaign.id);
    try {
      await promotionService.actOnVoucherCampaign(campaign.id, "submit");
      refresh();
    } catch (err: unknown) {
      setActionError(getApiErrorMessage(err) || t("vouchers.actionError"));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("vouchers.title")}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            {t("vouchers.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <FilterSelect
            label={t("common.statusLabel")}
            value={status}
            onValueChange={(value) => setStatus(value as StatusFilter)}
            options={[
              { value: "all", label: t("common.all") },
              ...(
                Object.keys(CAMPAIGN_STATUS_LABEL) as VoucherCampaignStatus[]
              ).map((value) => ({
                value,
                label: t(CAMPAIGN_STATUS_LABEL[value]),
              })),
            ]}
          />
          <Link
            href="/admin/finance/promotion"
            className={buttonVariants({ variant: "outline" })}
            data-testid="fund-free"
          >
            <PiggyBank className="size-4" />
            {fund
              ? interpolate(t("vouchers.fundFree"), { amount: vnd(fund.free) })
              : t("promotionFund.title")}
          </Link>
          {isAdmin && (
            <Button onClick={() => setEditing("new")} data-testid="campaign-new">
              <Plus className="size-4" />
              {t("vouchers.create")}
            </Button>
          )}
        </div>
      </div>

      {(error || actionError) && (
        <p
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          role="alert"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {actionError ??
            getApiErrorMessage(error) ??
            t("vouchers.loadError")}
        </p>
      )}

      <div className="rounded-lg border bg-card shadow-sm">
        {isLoading && items.length === 0 ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("vouchers.empty")}
          </p>
        ) : (
          <Table data-testid="campaigns">
            <TableHeader>
              <TableRow>
                <TableHead>{t("vouchers.colCampaign")}</TableHead>
                <TableHead>{t("vouchers.colDiscount")}</TableHead>
                <TableHead>{t("vouchers.colBudget")}</TableHead>
                <TableHead>{t("vouchers.colUsage")}</TableHead>
                <TableHead>{t("vouchers.colPeriod")}</TableHead>
                <TableHead>{t("common.statusLabel")}</TableHead>
                <TableHead className="text-right">
                  {t("common.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((campaign) => {
                const editable =
                  campaign.status === "draft" || campaign.status === "rejected";
                return (
                  <TableRow key={campaign.id}>
                    <TableCell className="max-w-64">
                      <span className="block text-sm font-medium">
                        {campaign.name}
                      </span>
                      <span className="block font-mono text-xs text-muted-foreground">
                        {campaign.code ?? t("vouchers.noCode")}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {t(APPLIES_TO_LABEL[campaign.appliesTo])}
                        {campaign.minPrice > 0 &&
                          ` · ≥ ${vnd(campaign.minPrice)}`}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">
                      <span className="font-medium">
                        {discountLabel(campaign, vnd, t("vouchers.upTo"))}
                      </span>
                      {!campaign.capAtPlatformFee && (
                        <span className="mt-1 flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
                          <AlertTriangle className="size-3" />
                          {t("vouchers.uncapped")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm whitespace-nowrap">
                      {vnd(campaign.spentAmount)} / {vnd(campaign.budget)}
                    </TableCell>
                    <TableCell className="text-sm whitespace-nowrap">
                      {campaign.usedCount} / {campaign.quota}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      {formatDateTime(campaign.startsAt, locale)}
                      <br />
                      {formatDateTime(campaign.endsAt, locale)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={CAMPAIGN_STATUS_BADGE[campaign.status]}
                      >
                        {t(CAMPAIGN_STATUS_LABEL[campaign.status])}
                      </Badge>
                      {campaign.rejectReason && (
                        <span className="mt-1 block max-w-56 text-xs text-destructive">
                          {interpolate(t("vouchers.rejectedBecause"), {
                            reason: campaign.rejectReason,
                          })}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="flex flex-wrap justify-end gap-2">
                        {isAdmin && editable && (
                          <>
                            <Button
                              variant="outline"
                              className="h-8 text-xs"
                              onClick={() => setEditing(campaign)}
                            >
                              <Pencil className="size-3.5" />
                              {t("vouchers.edit")}
                            </Button>
                            <Button
                              className="h-8 text-xs"
                              disabled={busyId === campaign.id}
                              onClick={() => submit(campaign)}
                              data-testid={`campaign-submit-${campaign.id}`}
                            >
                              <Send className="size-3.5" />
                              {t("vouchers.submit")}
                            </Button>
                          </>
                        )}
                        {isAccountant &&
                          campaign.status === "pending_approval" && (
                            <>
                              <Button
                                className="h-8 text-xs"
                                onClick={() =>
                                  setDecision({ campaign, action: "approve" })
                                }
                                data-testid={`campaign-approve-${campaign.id}`}
                              >
                                <Check className="size-3.5" />
                                {t("vouchers.approve")}
                              </Button>
                              <Button
                                variant="outline"
                                className="h-8 text-xs"
                                onClick={() =>
                                  setDecision({ campaign, action: "reject" })
                                }
                              >
                                <X className="size-3.5" />
                                {t("vouchers.reject")}
                              </Button>
                            </>
                          )}
                        {isAdmin && campaign.status === "active" && (
                          <Button
                            className="h-8 text-xs"
                            onClick={() => setGranting(campaign)}
                            data-testid={`campaign-grant-${campaign.id}`}
                          >
                            <Ticket className="size-3.5" />
                            {t("vouchers.grant")}
                          </Button>
                        )}
                        {(campaign.status === "active" ||
                          campaign.status === "ended") && (
                          <Button
                            variant="outline"
                            className="h-8 text-xs"
                            onClick={() => setHolders(campaign)}
                            data-testid={`campaign-holders-${campaign.id}`}
                          >
                            <Users className="size-3.5" />
                            {t("vouchers.holders")}
                          </Button>
                        )}
                        {isAccountant && campaign.status === "active" && (
                          <Button
                            variant="outline"
                            className="h-8 text-xs"
                            onClick={() =>
                              setDecision({ campaign, action: "end" })
                            }
                          >
                            <Square className="size-3.5" />
                            {t("vouchers.end")}
                          </Button>
                        )}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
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

      {editing !== null && (
        <VoucherCampaignForm
          open
          campaign={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}

      {granting && (
        <GrantVouchersDialog
          campaign={granting}
          onClose={() => setGranting(null)}
        />
      )}
      {holders && (
        <CampaignVouchersDialog
          campaign={holders}
          onClose={() => setHolders(null)}
        />
      )}

      <DecisionDialog
        key={decision ? `${decision.action}-${decision.campaign.id}` : "closed"}
        decision={decision}
        free={fund?.free ?? null}
        onClose={() => setDecision(null)}
        onDone={() => {
          setDecision(null);
          refresh();
        }}
      />
    </div>
  );
}

// The accountant's three decisions. Approving shows what the budget takes
// from the fund, and spells out the risk of a campaign not capped at the
// platform fee (§ B2 layer 3).
function DecisionDialog({
  decision,
  free,
  onClose,
  onDone,
}: {
  decision: Decision;
  free: number | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t, locale } = useTranslation();
  const [reason, setReason] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const vnd = (amount: number) => formatVnd(amount, locale);

  const campaign = decision?.campaign;
  const action = decision?.action;
  const short = action === "approve" && campaign && free !== null
    ? campaign.budget > free
    : false;
  const isValid = action !== "reject" || reason.trim().length > 0;

  const handleConfirm = async () => {
    if (!campaign || !action || !isValid) return;
    setError(null);
    setIsSaving(true);
    try {
      if (action === "reject") {
        await promotionService.rejectVoucherCampaign(
          campaign.id,
          reason.trim(),
        );
      } else {
        await promotionService.actOnVoucherCampaign(campaign.id, action);
      }
      onDone();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("vouchers.actionError"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={decision !== null}
      onOpenChange={(open) => !open && !isSaving && onClose()}
    >
      <DialogContent className="sm:max-w-md" data-testid="campaign-decision">
        {campaign && action && (
          <>
            <DialogHeader>
              <DialogTitle>
                {t(
                  action === "approve"
                    ? "vouchers.approveTitle"
                    : action === "reject"
                      ? "vouchers.rejectTitle"
                      : "vouchers.endTitle",
                )}
              </DialogTitle>
              <DialogDescription>
                {campaign.name}
                {campaign.code && ` · ${campaign.code}`}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2 text-sm">
              {action === "approve" && free !== null && (
                <p className={short ? "text-destructive" : undefined}>
                  {interpolate(
                    t(short ? "vouchers.approveShort" : "vouchers.approveBudget"),
                    { budget: vnd(campaign.budget), free: vnd(free) },
                  )}
                </p>
              )}
              {action === "approve" && !campaign.capAtPlatformFee && (
                <p
                  className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
                  data-testid="uncapped-warning"
                >
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  {t("vouchers.approveUncapped")}
                </p>
              )}
              {action === "reject" && (
                <div className="space-y-2">
                  <Label htmlFor="campaign-reject-reason">
                    {t("vouchers.rejectReason")}
                  </Label>
                  <Textarea
                    id="campaign-reject-reason"
                    rows={3}
                    maxLength={1000}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </div>
              )}
              {action === "end" && (
                <p className="text-muted-foreground">{t("vouchers.endHint")}</p>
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
                disabled={isSaving}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="button"
                variant={action === "approve" ? "default" : "destructive"}
                onClick={handleConfirm}
                disabled={!isValid || isSaving || short}
                data-testid="campaign-decision-confirm"
              >
                {isSaving && <Loader2 className="size-4 animate-spin" />}
                {t(
                  action === "approve"
                    ? "vouchers.approve"
                    : action === "reject"
                      ? "vouchers.reject"
                      : "vouchers.end",
                )}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
