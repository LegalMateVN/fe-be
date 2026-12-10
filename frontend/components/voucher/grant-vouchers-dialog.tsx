"use client";

import { AlertCircle, CheckCircle2, Info, Loader2, Send } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { interpolate } from "@/lib/i18n/translations";
import {
  AUDIENCE_LABEL,
  parseEmailList,
  VOUCHER_GRANT_MAX_EMAILS,
} from "@/lib/voucher";
import * as voucherService from "@/services/voucher.service";
import type { VoucherCampaign } from "@/types/promotion";
import type { GrantVouchersResult, VoucherAudience } from "@/types/voucher";

// The admin hands a running campaign's voucher to an audience
// (accountant-voucher.md § B4 step 3). Each client gets at most one per
// campaign; the result says how many got one, how many already had it, and
// which pasted addresses matched no client account.
export function GrantVouchersDialog({
  campaign,
  onClose,
}: {
  campaign: VoucherCampaign;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [audience, setAudience] = useState<VoucherAudience>("emails");
  const [since, setSince] = useState("");
  const [emailText, setEmailText] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GrantVouchersResult | null>(null);

  const emails = parseEmailList(emailText);
  const isValid =
    audience === "emails"
      ? emails.length > 0 && emails.length <= VOUCHER_GRANT_MAX_EMAILS
      : audience === "registered_since"
        ? since !== ""
        : true;

  const handleGrant = async () => {
    if (!isValid || isSaving) return;
    setError(null);
    setIsSaving(true);
    try {
      setResult(
        await voucherService.grantVouchers(campaign.id, {
          audience,
          // <input type="date"> is a local day: from its first moment.
          ...(audience === "registered_since"
            ? { registeredSince: new Date(`${since}T00:00:00`).toISOString() }
            : {}),
          ...(audience === "emails" ? { emails } : {}),
        }),
      );
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("vouchers.grantError"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent className="sm:max-w-lg" data-testid="grant-dialog">
        <DialogHeader>
          <DialogTitle>
            {interpolate(t("vouchers.grantTitle"), { name: campaign.name })}
          </DialogTitle>
          <DialogDescription>{t("vouchers.grantHint")}</DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-2 py-2 text-sm" role="status" data-testid="grant-result">
            <p className="flex items-start gap-2 font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              {interpolate(t("vouchers.grantDone"), { granted: result.granted })}
            </p>
            {result.alreadyHad > 0 && (
              <p className="text-muted-foreground">
                {interpolate(t("vouchers.grantAlreadyHad"), { n: result.alreadyHad })}
              </p>
            )}
            {result.skipped > 0 && (
              <p className="text-muted-foreground">
                {interpolate(t("vouchers.grantSkipped"), { n: result.skipped })}
              </p>
            )}
            {result.notFound.length > 0 && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                <p>
                  {interpolate(t("vouchers.grantNotFound"), {
                    n: result.notFound.length,
                  })}
                </p>
                <p className="mt-1 font-mono text-xs break-all">
                  {result.notFound.join(", ")}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="grant-audience">{t("vouchers.audience")}</Label>
              <Select
                value={audience}
                onValueChange={(next) => next && setAudience(next as VoucherAudience)}
              >
                <SelectTrigger id="grant-audience" className="w-full">
                  <SelectValue>{t(AUDIENCE_LABEL[audience])}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(AUDIENCE_LABEL) as VoucherAudience[]).map((option) => (
                    <SelectItem key={option} value={option}>
                      {t(AUDIENCE_LABEL[option])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {audience === "registered_since" && (
              <div className="space-y-2">
                <Label htmlFor="grant-since">{t("vouchers.registeredSince")}</Label>
                <Input
                  id="grant-since"
                  type="date"
                  value={since}
                  onChange={(e) => setSince(e.target.value)}
                  className="h-10"
                />
              </div>
            )}

            {audience === "emails" && (
              <div className="space-y-2">
                <Label htmlFor="grant-emails">{t("vouchers.emails")}</Label>
                <Textarea
                  id="grant-emails"
                  rows={5}
                  value={emailText}
                  onChange={(e) => setEmailText(e.target.value)}
                  placeholder="khach1@example.com&#10;khach2@example.com"
                />
                <p
                  className={
                    emails.length > VOUCHER_GRANT_MAX_EMAILS
                      ? "text-xs text-destructive"
                      : "text-xs text-muted-foreground"
                  }
                >
                  {interpolate(t("vouchers.emailsHint"), {
                    count: emails.length,
                    max: VOUCHER_GRANT_MAX_EMAILS,
                  })}
                </p>
              </div>
            )}

            {audience === "all" && (
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <Info className="mt-0.5 size-4 shrink-0" />
                {t("vouchers.audienceAllHint")}
              </p>
            )}

            {campaign.firstBookingOnly && (
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <Info className="mt-0.5 size-4 shrink-0" />
                {t("vouchers.firstBookingNote")}
              </p>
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
        )}

        <DialogFooter>
          {result ? (
            <Button type="button" onClick={onClose}>
              {t("common.close")}
            </Button>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
                {t("common.cancel")}
              </Button>
              <Button
                type="button"
                onClick={handleGrant}
                disabled={!isValid || isSaving}
                data-testid="grant-confirm"
              >
                {isSaving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}
                {t("vouchers.grantConfirm")}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
