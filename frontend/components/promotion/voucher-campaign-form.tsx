"use client";

import { AlertCircle, Loader2, Save } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { APPLIES_TO_LABEL, VOUCHER_MAX_PERCENT } from "@/lib/promotion";
import * as promotionService from "@/services/promotion.service";
import type {
  VoucherAppliesTo,
  VoucherCampaign,
  VoucherDiscountType,
} from "@/types/promotion";

const DAY_MS = 86_400_000;

// <input type="datetime-local"> speaks local time without a zone.
function toLocalInput(date: Date): string {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return shifted.toISOString().slice(0, 16);
}

// The admin's form for a voucher campaign (accountant-voucher.md § B3, B6):
// a new draft, or a draft / refused one edited. The backend checks
// everything again; this only keeps obviously wrong values from being sent.
export function VoucherCampaignForm({
  open,
  campaign,
  onClose,
  onSaved,
}: {
  open: boolean;
  // Null for a new one.
  campaign: VoucherCampaign | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const now = new Date();
  const [name, setName] = useState(campaign?.name ?? "");
  const [description, setDescription] = useState(campaign?.description ?? "");
  const [code, setCode] = useState(campaign?.code ?? "");
  const [discountType, setDiscountType] = useState<VoucherDiscountType>(
    campaign?.discountType ?? "fixed",
  );
  const [discountValue, setDiscountValue] = useState(
    String(campaign?.discountValue ?? 50_000),
  );
  const [maxDiscount, setMaxDiscount] = useState(
    campaign?.maxDiscount ? String(campaign.maxDiscount) : "",
  );
  const [minPrice, setMinPrice] = useState(String(campaign?.minPrice ?? 0));
  const [capAtPlatformFee, setCapAtPlatformFee] = useState(
    campaign?.capAtPlatformFee ?? true,
  );
  const [appliesTo, setAppliesTo] = useState<VoucherAppliesTo>(
    campaign?.appliesTo ?? "all",
  );
  const [firstBookingOnly, setFirstBookingOnly] = useState(
    campaign?.firstBookingOnly ?? false,
  );
  const [quota, setQuota] = useState(String(campaign?.quota ?? 100));
  const [budget, setBudget] = useState(String(campaign?.budget ?? 5_000_000));
  const [startsAt, setStartsAt] = useState(
    toLocalInput(campaign ? new Date(campaign.startsAt) : now),
  );
  const [endsAt, setEndsAt] = useState(
    toLocalInput(
      campaign
        ? new Date(campaign.endsAt)
        : new Date(now.getTime() + 30 * DAY_MS),
    ),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isPercent = discountType === "percent";
  const value = Number(discountValue);
  const isValid =
    name.trim().length > 0 &&
    Number.isInteger(value) &&
    (isPercent ? value >= 1 && value <= VOUCHER_MAX_PERCENT : value >= 1_000) &&
    Number(quota) >= 1 &&
    Number(budget) >= 1 &&
    startsAt < endsAt;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    setError(null);
    setIsSaving(true);
    const payload = {
      name: name.trim(),
      description: description.trim() || undefined,
      code: code.trim() || undefined,
      discountType,
      discountValue: value,
      maxDiscount: isPercent && maxDiscount ? Number(maxDiscount) : null,
      minPrice: Number(minPrice) || 0,
      capAtPlatformFee,
      appliesTo,
      firstBookingOnly,
      quota: Number(quota),
      budget: Number(budget),
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
    };
    try {
      if (campaign) {
        await promotionService.updateVoucherCampaign(campaign.id, payload);
      } else {
        await promotionService.createVoucherCampaign(payload);
      }
      onSaved();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("vouchers.saveError"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isSaving && onClose()}>
      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-xl"
        data-testid="campaign-form"
      >
        <form onSubmit={handleSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>
              {t(campaign ? "vouchers.formTitleEdit" : "vouchers.formTitleNew")}
            </DialogTitle>
            <DialogDescription>{t("vouchers.legalHint")}</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4 sm:grid-cols-2">
            <Field id="campaign-name" label={t("vouchers.fieldName")} wide>
              <Input
                id="campaign-name"
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field
              id="campaign-description"
              label={t("vouchers.fieldDescription")}
              wide
            >
              <Textarea
                id="campaign-description"
                rows={2}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
            <Field
              id="campaign-code"
              label={t("vouchers.fieldCode")}
              hint={t("vouchers.fieldCodeHint")}
              wide
            >
              <Input
                id="campaign-code"
                className="font-mono uppercase"
                maxLength={20}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
            </Field>
            <Field id="campaign-type" label={t("vouchers.fieldDiscountType")}>
              <Select
                value={discountType}
                onValueChange={(next) =>
                  next && setDiscountType(next as VoucherDiscountType)
                }
              >
                <SelectTrigger id="campaign-type" className="w-full">
                  <SelectValue>
                    {t(isPercent ? "vouchers.typePercent" : "vouchers.typeFixed")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fixed">{t("vouchers.typeFixed")}</SelectItem>
                  <SelectItem value="percent">
                    {t("vouchers.typePercent")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field
              id="campaign-value"
              label={t(
                isPercent
                  ? "vouchers.fieldDiscountPercent"
                  : "vouchers.fieldDiscountFixed",
              )}
            >
              <Input
                id="campaign-value"
                type="number"
                inputMode="numeric"
                min={isPercent ? 1 : 1_000}
                max={isPercent ? VOUCHER_MAX_PERCENT : undefined}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
              />
            </Field>
            {isPercent && (
              <Field id="campaign-max" label={t("vouchers.fieldMaxDiscount")}>
                <Input
                  id="campaign-max"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={maxDiscount}
                  onChange={(e) => setMaxDiscount(e.target.value)}
                />
              </Field>
            )}
            <Field id="campaign-min-price" label={t("vouchers.fieldMinPrice")}>
              <Input
                id="campaign-min-price"
                type="number"
                inputMode="numeric"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
              />
            </Field>
            <Field id="campaign-applies" label={t("vouchers.fieldAppliesTo")}>
              <Select
                value={appliesTo}
                onValueChange={(next) =>
                  next && setAppliesTo(next as VoucherAppliesTo)
                }
              >
                <SelectTrigger id="campaign-applies" className="w-full">
                  <SelectValue>{t(APPLIES_TO_LABEL[appliesTo])}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(APPLIES_TO_LABEL) as VoucherAppliesTo[]).map(
                    (option) => (
                      <SelectItem key={option} value={option}>
                        {t(APPLIES_TO_LABEL[option])}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </Field>
            <Field id="campaign-quota" label={t("vouchers.fieldQuota")}>
              <Input
                id="campaign-quota"
                type="number"
                inputMode="numeric"
                min={1}
                value={quota}
                onChange={(e) => setQuota(e.target.value)}
              />
            </Field>
            <Field id="campaign-budget" label={t("vouchers.fieldBudget")}>
              <Input
                id="campaign-budget"
                type="number"
                inputMode="numeric"
                min={1}
                step={100_000}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />
            </Field>
            <Field id="campaign-starts" label={t("vouchers.fieldStartsAt")}>
              <Input
                id="campaign-starts"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </Field>
            <Field id="campaign-ends" label={t("vouchers.fieldEndsAt")}>
              <Input
                id="campaign-ends"
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </Field>
            <label className="flex items-start gap-3 sm:col-span-2">
              <Switch
                checked={capAtPlatformFee}
                onCheckedChange={setCapAtPlatformFee}
                aria-label={t("vouchers.fieldCap")}
              />
              <span className="text-sm">
                {t("vouchers.fieldCap")}
                <span className="block text-xs text-muted-foreground">
                  {t("vouchers.fieldCapHint")}
                </span>
              </span>
            </label>
            <label className="flex items-center gap-3 sm:col-span-2">
              <Switch
                checked={firstBookingOnly}
                onCheckedChange={setFirstBookingOnly}
                aria-label={t("vouchers.fieldFirstBooking")}
              />
              <span className="text-sm">{t("vouchers.fieldFirstBooking")}</span>
            </label>
            {error && (
              <p
                className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive sm:col-span-2"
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
              type="submit"
              disabled={!isValid || isSaving}
              data-testid="campaign-save"
            >
              {isSaving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              {t("vouchers.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  id,
  label,
  hint,
  wide = false,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={wide ? "space-y-2 sm:col-span-2" : "space-y-2"}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
