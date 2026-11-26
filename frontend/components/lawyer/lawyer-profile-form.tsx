"use client";

import { AlertCircle, CheckCircle2, Loader2, Lock, Save } from "lucide-react";
import { useState } from "react";

import {
  PracticeProfileFields,
  toFieldsPayload,
  toFieldsState,
  yearsOfExperienceError,
  type PracticeFieldsState,
} from "@/components/lawyer/practice-profile-fields";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import * as lawyerService from "@/services/lawyer.service";
import type { MyLawyerProfile } from "@/types/lawyer";
import type { PracticeArea } from "@/types/practice-area";

interface LawyerProfileFormProps {
  profile: MyLawyerProfile;
  practiceAreas: PracticeArea[];
  onSaved: (profile: MyLawyerProfile) => void;
}

// The practice profile, edited directly only before the first approval.
// Under review it is locked; once approved it only shows what is live, and
// every change goes through LawyerCredentialUpdateSection (§5).
//
// Re-mounted by the page (key) when the verification status changes, so the
// fields re-sync after a submit/approval without wiping unsaved edits on
// unrelated updates (experiences, documents).
export function LawyerProfileForm({
  profile,
  practiceAreas,
  onSaved,
}: LawyerProfileFormProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<PracticeFieldsState>(() => toFieldsState(profile));
  const [yearsError, setYearsError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const { canEditProfile } = profile.permissions;
  const isApproved = profile.verificationStatus === "approved";
  // Locked: the live profile, which an approved update request may change
  // without a status change (so no re-mount).
  const shown = canEditProfile ? form : toFieldsState(profile);

  const handleChange = (next: PracticeFieldsState) => {
    setForm(next);
    setSuccess(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    const nextYearsError = yearsOfExperienceError(form) ? t("lawyerProfile.yearsInvalid") : null;
    setYearsError(nextYearsError);
    if (nextYearsError) return;

    setIsSaving(true);
    try {
      const updated = await lawyerService.updateMyProfile(toFieldsPayload(form));
      setForm(toFieldsState(updated));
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
            : isApproved
              ? t("lawyerProfile.lockedApproved")
              : t("lawyerProfile.lockedPending")}
        </p>
      </div>

      <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
        {isApproved && (
          <p
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
            data-testid="profile-locked-approved"
          >
            <Lock className="size-3.5 shrink-0" />
            {t("lawyerProfile.lockedApprovedHint")}
          </p>
        )}
        <PracticeProfileFields
          value={shown}
          onChange={handleChange}
          practiceAreas={practiceAreas}
          selectedAreas={profile.practiceAreas}
          disabled={!canEditProfile || isSaving}
          yearsError={yearsError}
          idPrefix="lawyer"
        />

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
            <Button type="submit" disabled={isSaving} className="h-10 w-full sm:w-auto">
              {isSaving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              {t("lawyerProfile.saveButton")}
            </Button>
          </div>
        )}
      </form>
    </section>
  );
}
