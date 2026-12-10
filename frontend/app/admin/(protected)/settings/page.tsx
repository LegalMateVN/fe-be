"use client";

import { AlertCircle, CheckCircle2, Loader2, Save } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import * as platformSettingsService from "@/services/platform-settings.service";
import type {
  PlatformSettings,
  PlatformSettingsField,
  UpdatePlatformSettingsPayload,
} from "@/types/platform-settings";

type Unit = "percent" | "vnd" | "seconds" | "minutes" | "hours" | "days";

interface FieldConfig {
  field: PlatformSettingsField;
  label: TranslationKey;
  unit: Unit;
  // Mirrors UpdatePlatformSettingDto on the backend.
  min: number;
  max?: number;
  step?: number;
  options?: number[];
}

const UNIT_LABEL: Record<Unit, TranslationKey> = {
  percent: "adminSettings.unitPercent",
  vnd: "adminSettings.unitVnd",
  seconds: "adminSettings.unitSeconds",
  minutes: "adminSettings.unitMinutes",
  hours: "adminSettings.unitHours",
  days: "adminSettings.unitDays",
};

const SECTIONS: { title: TranslationKey; fields: FieldConfig[] }[] = [
  {
    title: "adminSettings.sectionPricing",
    fields: [
      { field: "platformFeePercent", label: "adminSettings.platformFeePercent", unit: "percent", min: 0, max: 50, step: 0.01 },
      { field: "minServicePrice", label: "adminSettings.minServicePrice", unit: "vnd", min: 0, step: 1000 },
      { field: "maxServicePrice", label: "adminSettings.maxServicePrice", unit: "vnd", min: 0, step: 1000 },
    ],
  },
  {
    title: "adminSettings.sectionNewLawyer",
    fields: [
      { field: "newLawyerFeePercent", label: "adminSettings.newLawyerFeePercent", unit: "percent", min: 0, max: 50, step: 0.01 },
      { field: "newLawyerPromoHours", label: "adminSettings.newLawyerPromoHours", unit: "hours", min: 0, max: 720 },
    ],
  },
  {
    title: "adminSettings.sectionConsultation",
    fields: [
      { field: "requestResponseHours", label: "adminSettings.requestResponseHours", unit: "hours", min: 1, max: 168 },
      { field: "instantResponseSeconds", label: "adminSettings.instantResponseSeconds", unit: "seconds", min: 30, max: 600 },
      { field: "cancelCutoffMinutes", label: "adminSettings.cancelCutoffMinutes", unit: "minutes", min: 0, max: 1440 },
      { field: "reminderBeforeMinutes", label: "adminSettings.reminderBeforeMinutes", unit: "minutes", min: 0, max: 120 },
      { field: "joinEarlyMinutes", label: "adminSettings.joinEarlyMinutes", unit: "minutes", min: 0, max: 30 },
      { field: "roomGraceMinutes", label: "adminSettings.roomGraceMinutes", unit: "minutes", min: 0, max: 30 },
      { field: "noShowCancelMinutes", label: "adminSettings.noShowCancelMinutes", unit: "minutes", min: 1, max: 60 },
      { field: "earningHoldHours", label: "adminSettings.earningHoldHours", unit: "hours", min: 0, max: 720 },
    ],
  },
  {
    title: "adminSettings.sectionSchedule",
    fields: [
      { field: "slotStepMinutes", label: "adminSettings.slotStepMinutes", unit: "minutes", min: 15, max: 60, options: [15, 30, 60] },
      { field: "scheduleHorizonDays", label: "adminSettings.scheduleHorizonDays", unit: "days", min: 1, max: 60 },
    ],
  },
  {
    title: "adminSettings.sectionWithdrawal",
    fields: [
      { field: "minWithdrawalAmount", label: "adminSettings.minWithdrawalAmount", unit: "vnd", min: 10000, step: 1000 },
      { field: "dailyWithdrawalLimit", label: "adminSettings.dailyWithdrawalLimit", unit: "vnd", min: 10000, step: 1000 },
    ],
  },
];

const ALL_FIELDS = SECTIONS.flatMap((section) => section.fields);

type FormState = Record<PlatformSettingsField, string>;

function toFormState(settings: PlatformSettings): FormState {
  return Object.fromEntries(
    ALL_FIELDS.map(({ field }) => [field, String(settings[field])]),
  ) as FormState;
}

function isValidValue(config: FieldConfig, value: number): boolean {
  if (!Number.isFinite(value) || value < config.min) return false;
  if (config.max !== undefined && value > config.max) return false;
  if (config.options && !config.options.includes(value)) return false;
  // Only the fee may have decimals (2 places); everything else is an integer.
  return config.unit === "percent"
    ? Math.round(value * 100) === value * 100
    : Number.isInteger(value);
}

export default function PlatformSettingsPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("adminSettings.title")} · LegalMateVN Admin`);

  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<PlatformSettingsField, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    platformSettingsService
      .getPlatformSettings()
      .then((data) => {
        setSettings(data);
        setForm(toFormState(data));
      })
      .catch((err: unknown) =>
        setError(getApiErrorMessage(err) || t("adminSettings.fetchError")),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const numberFormatter = new Intl.NumberFormat(locale === "en" ? "en-US" : "vi-VN");

  const handleChange = (field: PlatformSettingsField, value: string) => {
    setForm((current) => current && { ...current, [field]: value });
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setSuccess(false);
  };

  const validate = (values: Record<PlatformSettingsField, number>) => {
    const errors: Partial<Record<PlatformSettingsField, string>> = {};
    for (const config of ALL_FIELDS) {
      if (!isValidValue(config, values[config.field])) {
        errors[config.field] =
          config.max === undefined
            ? interpolate(t("adminSettings.errorMin"), { min: numberFormatter.format(config.min) })
            : interpolate(t("adminSettings.errorRange"), {
                min: numberFormatter.format(config.min),
                max: numberFormatter.format(config.max),
              });
      }
    }
    if (!errors.maxServicePrice && values.minServicePrice > values.maxServicePrice) {
      errors.maxServicePrice = t("adminSettings.errorServicePriceRange");
    }
    if (!errors.dailyWithdrawalLimit && values.minWithdrawalAmount > values.dailyWithdrawalLimit) {
      errors.dailyWithdrawalLimit = t("adminSettings.errorWithdrawalRange");
    }
    if (!errors.newLawyerFeePercent && values.newLawyerFeePercent > values.platformFeePercent) {
      errors.newLawyerFeePercent = t("adminSettings.errorNewLawyerFeeRange");
    }
    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || !settings) return;
    setError(null);
    setSuccess(false);

    const values = Object.fromEntries(
      ALL_FIELDS.map(({ field }) => [field, form[field].trim() === "" ? NaN : Number(form[field])]),
    ) as Record<PlatformSettingsField, number>;
    const errors = validate(values);
    setFieldErrors(errors);
    if (Object.values(errors).some(Boolean)) return;

    // Only what changed, so two admins editing different sections don't
    // overwrite each other's values.
    const payload: UpdatePlatformSettingsPayload = Object.fromEntries(
      ALL_FIELDS.filter(({ field }) => values[field] !== settings[field]).map(
        ({ field }) => [field, values[field]],
      ),
    );
    if (Object.keys(payload).length === 0) {
      setSuccess(true);
      return;
    }

    setIsSaving(true);
    try {
      const updated = await platformSettingsService.updatePlatformSettings(payload);
      setSettings(updated);
      setForm(toFormState(updated));
      setSuccess(true);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("adminSettings.saveError"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">{t("adminSettings.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("adminSettings.subtitle")}</p>
        {settings && (
          <p className="mt-1 text-xs text-muted-foreground">
            {t("adminSettings.updatedAt")} {formatDateTime(settings.updatedAt, locale)}
          </p>
        )}
      </div>

      {!form ? (
        error ? (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
            <AlertCircle className="size-5" /> {error}
          </div>
        ) : (
          <div className="flex justify-center py-24">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        )
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {SECTIONS.map((section) => (
            <section key={section.title} className="rounded-lg border bg-card p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-semibold">{t(section.title)}</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {section.fields.map((config) => {
                  const id = `setting-${config.field}`;
                  const fieldError = fieldErrors[config.field];
                  const numericValue = Number(form[config.field]);
                  return (
                    <div key={config.field} className="space-y-1.5">
                      <Label htmlFor={id}>{t(config.label)}</Label>
                      <div className="relative">
                        {config.options ? (
                          <Select
                            value={form[config.field]}
                            onValueChange={(value) =>
                              value && handleChange(config.field, value as string)
                            }
                            disabled={isSaving}
                          >
                            <SelectTrigger id={id} className="w-full">
                              <SelectValue>
                                {form[config.field]} {t(UNIT_LABEL[config.unit])}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {config.options.map((option) => (
                                <SelectItem key={option} value={String(option)}>
                                  {option} {t(UNIT_LABEL[config.unit])}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input
                            id={id}
                            type="number"
                            inputMode="decimal"
                            min={config.min}
                            max={config.max}
                            step={config.step ?? 1}
                            value={form[config.field]}
                            onChange={(e) => handleChange(config.field, e.target.value)}
                            disabled={isSaving}
                            aria-invalid={Boolean(fieldError)}
                            className="pr-16"
                          />
                        )}
                        {!config.options && (
                          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
                            {t(UNIT_LABEL[config.unit])}
                          </span>
                        )}
                      </div>
                      {fieldError ? (
                        <p className="text-xs text-destructive">{fieldError}</p>
                      ) : (
                        config.unit === "vnd" &&
                        Number.isFinite(numericValue) && (
                          <p className="text-xs tabular-nums text-muted-foreground">
                            {numberFormatter.format(numericValue)} {t(UNIT_LABEL.vnd)}
                          </p>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="size-4 shrink-0" /> {error}
            </div>
          )}
          {success && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
              <CheckCircle2 className="size-4 shrink-0" /> {t("adminSettings.saveSuccess")}
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" disabled={isSaving} className="h-10 w-full sm:w-auto">
              {isSaving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              {t("adminSettings.saveButton")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
