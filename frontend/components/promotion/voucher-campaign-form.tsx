"use client";

import { AlertCircle, AlertTriangle, Loader2, Save } from "lucide-react";
import { useEffect, useState } from "react";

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
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { APPLIES_TO_LABEL, VOUCHER_MAX_PERCENT } from "@/lib/promotion";
import {
  CAMPAIGN_FIELDS,
  checkCampaignForm,
  MONEY_PARAMS,
  type CampaignField,
  type Issue,
} from "@/lib/voucher-campaign-rules";
import { getPlatformSettings } from "@/services/platform-settings.service";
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
// everything again. Every field says what is wrong with it (red, blocks
// saving) and what is allowed but worth knowing (amber): against the
// platform fee, the 50% legal cap, the budget and the fund.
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
  const { t, locale } = useTranslation();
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

  // Which fields were changed (their errors show at once) and whether
  // Save was pressed (then every error shows).
  const [touched, setTouched] = useState<Set<CampaignField>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const [rules, setRules] = useState<{
    platformFeePercent: number;
    maxServicePrice: number;
  } | null>(null);
  const [fundFree, setFundFree] = useState<number | null>(null);

  useEffect(() => {
    getPlatformSettings()
      .then(({ platformFeePercent, maxServicePrice }) =>
        setRules({ platformFeePercent, maxServicePrice }),
      )
      .catch(() => setRules(null));
    promotionService
      .getPromotionFund()
      .then((fund) => setFundFree(fund.free))
      .catch(() => setFundFree(null));
  }, []);

  const touch = (field: CampaignField) =>
    setTouched((current) =>
      current.has(field) ? current : new Set(current).add(field),
    );

  const isPercent = discountType === "percent";
  const value = Number(discountValue);
  const { errors, warnings } = checkCampaignForm(
    {
      name,
      code,
      discountType,
      discountValue,
      maxDiscount,
      minPrice,
      capAtPlatformFee,
      quota,
      budget,
      startsAt,
      endsAt,
    },
    {
      platformFeePercent: rules?.platformFeePercent ?? null,
      maxServicePrice: rules?.maxServicePrice ?? null,
      fundFree,
      now,
    },
  );
  const errorCount = Object.keys(errors).length;
  const isValid = errorCount === 0;

  const describe = (issue: Issue) => {
    const params: Record<string, string | number> = { ...issue.params };
    for (const key of MONEY_PARAMS) {
      if (typeof params[key] === "number") {
        params[key] = formatVnd(params[key] as number, locale);
      }
    }
    return interpolate(t(issue.key), params);
  };
  // The error under a field, once it was changed or Save was pressed.
  const errorOf = (field: CampaignField) => {
    const issue = errors[field];
    return issue && (submitted || touched.has(field))
      ? describe(issue)
      : undefined;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) {
      setSubmitted(true);
      const first = CAMPAIGN_FIELDS.find((field) => errors[field]);
      if (first) {
        document.getElementById(FIELD_ID[first])?.focus();
      }
      return;
    }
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
            <Field id="campaign-name" error={errorOf("name")} label={t("vouchers.fieldName")} wide>
              <Input
                id="campaign-name"
                aria-invalid={Boolean(errorOf("name"))}
                aria-describedby={errorOf("name") ? "campaign-name-error" : undefined}
                maxLength={120}
                value={name}
                onChange={(e) => {
                  touch("name");
                  setName(e.target.value);
                }}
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
              error={errorOf("code")}
              label={t("vouchers.fieldCode")}
              hint={t("vouchers.fieldCodeHint")}
              wide
            >
              <Input
                id="campaign-code"
                aria-invalid={Boolean(errorOf("code"))}
                aria-describedby={errorOf("code") ? "campaign-code-error" : undefined}
                className="font-mono uppercase"
                maxLength={20}
                value={code}
                onChange={(e) => {
                  touch("code");
                  setCode(e.target.value.toUpperCase());
                }}
              />
            </Field>
            <Field id="campaign-type" label={t("vouchers.fieldDiscountType")}>
              <Select
                value={discountType}
                onValueChange={(next) => {
                  if (!next) return;
                  touch("discountValue");
                  setDiscountType(next as VoucherDiscountType);
                }}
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
              error={errorOf("discountValue")}
              label={t(
                isPercent
                  ? "vouchers.fieldDiscountPercent"
                  : "vouchers.fieldDiscountFixed",
              )}
            >
              <Input
                id="campaign-value"
                aria-invalid={Boolean(errorOf("discountValue"))}
                aria-describedby={errorOf("discountValue") ? "campaign-value-error" : undefined}
                type="number"
                inputMode="numeric"
                min={isPercent ? 1 : 1_000}
                max={isPercent ? VOUCHER_MAX_PERCENT : undefined}
                value={discountValue}
                onChange={(e) => {
                  touch("discountValue");
                  setDiscountValue(e.target.value);
                }}
              />
            </Field>
            {isPercent && (
              <Field id="campaign-max" error={errorOf("maxDiscount")} label={t("vouchers.fieldMaxDiscount")}>
                <Input
                  id="campaign-max"
                  aria-invalid={Boolean(errorOf("maxDiscount"))}
                  aria-describedby={errorOf("maxDiscount") ? "campaign-max-error" : undefined}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={maxDiscount}
                  onChange={(e) => {
                    touch("maxDiscount");
                    setMaxDiscount(e.target.value);
                  }}
                />
              </Field>
            )}
            <Field id="campaign-min-price" error={errorOf("minPrice")} label={t("vouchers.fieldMinPrice")}>
              <Input
                id="campaign-min-price"
                aria-invalid={Boolean(errorOf("minPrice"))}
                aria-describedby={errorOf("minPrice") ? "campaign-min-price-error" : undefined}
                type="number"
                inputMode="numeric"
                min={0}
                value={minPrice}
                onChange={(e) => {
                  touch("minPrice");
                  setMinPrice(e.target.value);
                }}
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
            <Field id="campaign-quota" error={errorOf("quota")} label={t("vouchers.fieldQuota")}>
              <Input
                id="campaign-quota"
                aria-invalid={Boolean(errorOf("quota"))}
                aria-describedby={errorOf("quota") ? "campaign-quota-error" : undefined}
                type="number"
                inputMode="numeric"
                min={1}
                value={quota}
                onChange={(e) => {
                  touch("quota");
                  setQuota(e.target.value);
                }}
              />
            </Field>
            <Field id="campaign-budget" error={errorOf("budget")} label={t("vouchers.fieldBudget")}>
              <Input
                id="campaign-budget"
                aria-invalid={Boolean(errorOf("budget"))}
                aria-describedby={errorOf("budget") ? "campaign-budget-error" : undefined}
                type="number"
                inputMode="numeric"
                min={1}
                step={100_000}
                value={budget}
                onChange={(e) => {
                  touch("budget");
                  setBudget(e.target.value);
                }}
              />
            </Field>
            <Field id="campaign-starts" error={errorOf("startsAt")} label={t("vouchers.fieldStartsAt")}>
              <Input
                id="campaign-starts"
                aria-invalid={Boolean(errorOf("startsAt"))}
                aria-describedby={errorOf("startsAt") ? "campaign-starts-error" : undefined}
                type="datetime-local"
                value={startsAt}
                onChange={(e) => {
                  touch("startsAt");
                  setStartsAt(e.target.value);
                }}
              />
            </Field>
            <Field id="campaign-ends" error={errorOf("endsAt")} label={t("vouchers.fieldEndsAt")}>
              <Input
                id="campaign-ends"
                aria-invalid={Boolean(errorOf("endsAt"))}
                aria-describedby={errorOf("endsAt") ? "campaign-ends-error" : undefined}
                type="datetime-local"
                value={endsAt}
                onChange={(e) => {
                  touch("endsAt");
                  setEndsAt(e.target.value);
                }}
              />
            </Field>
            <label className="flex items-start gap-3 sm:col-span-2">
              <Switch
                checked={capAtPlatformFee}
                onCheckedChange={(checked) => {
                  touch("discountValue");
                  setCapAtPlatformFee(checked);
                }}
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
            {warnings.length > 0 && (
              <div
                className="space-y-1.5 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 sm:col-span-2 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
                data-testid="campaign-warnings"
              >
                {warnings.map((warning) => (
                  <p key={warning.key} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    {describe(warning)}
                  </p>
                ))}
              </div>
            )}
            {submitted && !isValid && (
              <p
                className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive sm:col-span-2"
                role="alert"
                data-testid="campaign-invalid"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                {interpolate(t("vouchers.errSummary"), { count: errorCount })}
              </p>
            )}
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
              disabled={isSaving}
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

const FIELD_ID: Record<CampaignField, string> = {
  name: "campaign-name",
  code: "campaign-code",
  discountValue: "campaign-value",
  maxDiscount: "campaign-max",
  minPrice: "campaign-min-price",
  quota: "campaign-quota",
  budget: "campaign-budget",
  startsAt: "campaign-starts",
  endsAt: "campaign-ends",
};

function Field({
  id,
  label,
  hint,
  error,
  wide = false,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  // Why the value can't be saved, under the field.
  error?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={wide ? "space-y-2 sm:col-span-2" : "space-y-2"}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p
          id={`${id}-error`}
          className="flex items-start gap-1 text-xs text-destructive"
          data-testid={`${id}-error`}
        >
          <AlertCircle className="mt-px size-3.5 shrink-0" />
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
