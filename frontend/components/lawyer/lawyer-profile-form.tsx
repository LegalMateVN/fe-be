"use client";

import { AlertCircle, CheckCircle2, Loader2, Lock, Save } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { interpolate } from "@/lib/i18n/translations";
import { practiceAreaName } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import * as lawyerService from "@/services/lawyer.service";
import type { MyLawyerProfile, UpdateLawyerProfilePayload } from "@/types/lawyer";
import type { PracticeArea, PracticeAreaSummary } from "@/types/practice-area";

// Must match UpdateLawyerProfileDto on the backend.
const MAX_BIO_LENGTH = 3000;
const MAX_PRACTICE_AREAS = 10;
const MAX_YEARS_OF_EXPERIENCE = 70;

interface FormState {
  bio: string;
  yearsOfExperience: string;
  licenseNumber: string;
  barAssociation: string;
  lawFirm: string;
  province: string;
  practiceAreaIds: number[];
}

function toFormState(profile: MyLawyerProfile): FormState {
  return {
    bio: profile.bio ?? "",
    yearsOfExperience:
      profile.yearsOfExperience === null ? "" : String(profile.yearsOfExperience),
    licenseNumber: profile.licenseNumber ?? "",
    barAssociation: profile.barAssociation ?? "",
    lawFirm: profile.lawFirm ?? "",
    province: profile.province ?? "",
    practiceAreaIds: profile.practiceAreas.map((area) => area.id),
  };
}

const emptyToNull = (value: string) => (value.trim() ? value.trim() : null);

interface LawyerProfileFormProps {
  profile: MyLawyerProfile;
  practiceAreas: PracticeArea[];
  onSaved: (profile: MyLawyerProfile) => void;
}

// Re-mounted by the page (key) when the verification status changes, so the
// fields re-sync after a submit/approval without wiping unsaved edits on
// unrelated updates (experiences, documents).
export function LawyerProfileForm({
  profile,
  practiceAreas,
  onSaved,
}: LawyerProfileFormProps) {
  const { t, locale } = useTranslation();
  const [form, setForm] = useState<FormState>(() => toFormState(profile));
  const [yearsError, setYearsError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const { canEditProfile, canEditSensitiveFields } = profile.permissions;
  const isLocked = !canEditProfile || isSaving;
  const isSensitiveLocked = !canEditSensitiveFields || isSaving;

  // A hidden (deactivated) area the lawyer had already picked stays visible
  // so it can still be unselected.
  const areaOptions: PracticeAreaSummary[] = [
    ...practiceAreas,
    ...profile.practiceAreas.filter(
      (selected) => !practiceAreas.some((area) => area.id === selected.id),
    ),
  ];

  const update = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
    setSuccess(false);
  };

  const toggleArea = (id: number) => {
    const selected = form.practiceAreaIds.includes(id);
    if (!selected && form.practiceAreaIds.length >= MAX_PRACTICE_AREAS) return;
    update(
      "practiceAreaIds",
      selected
        ? form.practiceAreaIds.filter((areaId) => areaId !== id)
        : [...form.practiceAreaIds, id],
    );
  };

  const validateYears = (): string | null => {
    if (!form.yearsOfExperience.trim()) return null;
    const years = Number(form.yearsOfExperience);
    return Number.isInteger(years) && years >= 0 && years <= MAX_YEARS_OF_EXPERIENCE
      ? null
      : t("lawyerProfile.yearsInvalid");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    const nextYearsError = validateYears();
    setYearsError(nextYearsError);
    if (nextYearsError) return;

    const payload: UpdateLawyerProfilePayload = {
      bio: emptyToNull(form.bio),
      yearsOfExperience: form.yearsOfExperience.trim()
        ? Number(form.yearsOfExperience)
        : null,
      lawFirm: emptyToNull(form.lawFirm),
      province: emptyToNull(form.province),
      practiceAreaIds: form.practiceAreaIds,
      ...(canEditSensitiveFields && {
        licenseNumber: emptyToNull(form.licenseNumber),
        barAssociation: emptyToNull(form.barAssociation),
      }),
    };

    setIsSaving(true);
    try {
      const updated = await lawyerService.updateMyProfile(payload);
      setForm(toFormState(updated));
      setSuccess(true);
      onSaved(updated);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("lawyerProfile.saveError"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="rounded-lg border bg-card p-5 shadow-sm">
      <div className="mb-5">
        <h2 className="text-lg font-semibold">{t("lawyerProfile.title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {canEditProfile
            ? t("lawyerProfile.subtitle")
            : t("lawyerProfile.lockedPending")}
        </p>
      </div>

      <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="lawyer-license-number">
              {t("lawyerProfile.licenseNumberLabel")}
            </Label>
            <Input
              id="lawyer-license-number"
              value={form.licenseNumber}
              onChange={(e) => update("licenseNumber", e.target.value)}
              placeholder="12345/TP/LS-CCHN"
              maxLength={50}
              disabled={isSensitiveLocked}
              className="h-10"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lawyer-bar-association">
              {t("lawyerProfile.barAssociationLabel")}
            </Label>
            <Input
              id="lawyer-bar-association"
              value={form.barAssociation}
              onChange={(e) => update("barAssociation", e.target.value)}
              placeholder={t("lawyerProfile.barAssociationPlaceholder")}
              maxLength={150}
              disabled={isSensitiveLocked}
              className="h-10"
            />
          </div>
        </div>
        {canEditProfile && !canEditSensitiveFields && (
          <p className="-mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="size-3.5" />
            {t("lawyerProfile.sensitiveLockedHint")}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="lawyer-years">
              {t("lawyerProfile.yearsOfExperienceLabel")}
            </Label>
            <Input
              id="lawyer-years"
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_YEARS_OF_EXPERIENCE}
              value={form.yearsOfExperience}
              onChange={(e) => update("yearsOfExperience", e.target.value)}
              disabled={isLocked}
              aria-invalid={Boolean(yearsError)}
              className="h-10"
            />
            {yearsError && (
              <p className="text-xs text-destructive">{yearsError}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="lawyer-province">
              {t("lawyerProfile.provinceLabel")}
            </Label>
            <Input
              id="lawyer-province"
              value={form.province}
              onChange={(e) => update("province", e.target.value)}
              placeholder={t("lawyerProfile.provincePlaceholder")}
              maxLength={100}
              disabled={isLocked}
              className="h-10"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lawyer-law-firm">
              {t("lawyerProfile.lawFirmLabel")}
            </Label>
            <Input
              id="lawyer-law-firm"
              value={form.lawFirm}
              onChange={(e) => update("lawFirm", e.target.value)}
              placeholder={t("lawyerProfile.lawFirmPlaceholder")}
              maxLength={150}
              disabled={isLocked}
              className="h-10"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <Label htmlFor="lawyer-bio">{t("lawyerProfile.bioLabel")}</Label>
            <span className="text-xs tabular-nums text-muted-foreground">
              {form.bio.length}/{MAX_BIO_LENGTH}
            </span>
          </div>
          <Textarea
            id="lawyer-bio"
            value={form.bio}
            onChange={(e) => update("bio", e.target.value)}
            placeholder={t("lawyerProfile.bioPlaceholder")}
            maxLength={MAX_BIO_LENGTH}
            rows={5}
            disabled={isLocked}
          />
        </div>

        <div className="space-y-2">
          <Label>{t("lawyerProfile.practiceAreasLabel")}</Label>
          <p className="text-xs text-muted-foreground">
            {interpolate(t("lawyerProfile.practiceAreasHint"), {
              max: MAX_PRACTICE_AREAS,
            })}
          </p>
          <div className="flex flex-wrap gap-2">
            {areaOptions.map((area) => {
              const isSelected = form.practiceAreaIds.includes(area.id);
              return (
                <button
                  key={area.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => toggleArea(area.id)}
                  disabled={isLocked}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                    isSelected
                      ? "border-primary bg-primary/5 font-medium text-primary ring-1 ring-primary"
                      : "border-border hover:border-primary/40 hover:bg-accent/40",
                  )}
                >
                  {practiceAreaName(area, locale)}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            {error}
          </div>
        )}
        {success && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
            <CheckCircle2 className="size-4 shrink-0" />
            {t("lawyerProfile.saveSuccess")}
          </div>
        )}

        {canEditProfile && (
          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={isSaving}
              className="h-10 w-full sm:w-auto"
            >
              {isSaving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              {t("lawyerProfile.saveButton")}
            </Button>
          </div>
        )}
      </form>
    </section>
  );
}
