"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { LawyerCredentialUpdateSection } from "@/components/lawyer/lawyer-credential-update-section";
import { LawyerDocumentSection } from "@/components/lawyer/lawyer-document-section";
import { LawyerExperienceSection } from "@/components/lawyer/lawyer-experience-section";
import { LawyerProfileForm } from "@/components/lawyer/lawyer-profile-form";
import { LawyerStatusBanner } from "@/components/lawyer/lawyer-status-banner";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { REQUIREMENT_LABEL } from "@/lib/lawyer";
import * as lawyerService from "@/services/lawyer.service";
import * as practiceAreaService from "@/services/practice-area.service";
import type { MyLawyerProfile, ProfileRequirement } from "@/types/lawyer";
import type { PracticeArea } from "@/types/practice-area";

type IncompleteError = {
  response?: {
    status?: number;
    data?: { data?: { missingRequirements?: ProfileRequirement[] } };
  };
};

// The backend answers an incomplete submission with 400 and the missing
// items — refresh the checklist from them instead of only showing the text.
function getMissingRequirements(err: unknown): ProfileRequirement[] | null {
  const response = (err as IncompleteError)?.response;
  if (response?.status !== 400) return null;
  return response.data?.data?.missingRequirements ?? null;
}

export default function LawyerHomePage() {
  const { t } = useTranslation();
  useDocumentTitle(`${t("lawyerHome.title")} · LegalMateVN`);

  const [profile, setProfile] = useState<MyLawyerProfile | null>(null);
  const [practiceAreas, setPracticeAreas] = useState<PracticeArea[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    try {
      setProfile(await lawyerService.getMyProfile());
      setLoadError(null);
    } catch (err: unknown) {
      setLoadError(getApiErrorMessage(err) || t("lawyerHome.loadError"));
    }
    // t only changes with the locale; reloading the profile then isn't needed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadProfile();
      practiceAreaService
        .getPracticeAreas()
        .then(setPracticeAreas)
        .catch(() => setLoadError(t("lawyerHome.loadError")));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadProfile]);

  const handleProfileChange = (updated: MyLawyerProfile) => {
    setProfile(updated);
    setSubmitError(null);
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      setProfile(await lawyerService.submitForReview());
    } catch (err: unknown) {
      const missing = getMissingRequirements(err);
      if (missing && profile) {
        setProfile({ ...profile, missingRequirements: missing });
        setSubmitError(
          `${getApiErrorMessage(err)}: ${missing
            .map((requirement) => t(REQUIREMENT_LABEL[requirement]))
            .join(", ")}`,
        );
      } else {
        setSubmitError(getApiErrorMessage(err) || t("lawyerHome.submitError"));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loadError && !profile) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
        <AlertCircle className="size-5" /> {loadError}
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin text-primary" />
        {t("lawyerHome.loading")}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("lawyerHome.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("lawyerHome.subtitle")}</p>
      </div>

      <LawyerStatusBanner
        profile={profile}
        isSubmitting={isSubmitting}
        submitError={submitError}
        onSubmit={handleSubmit}
      />

      <LawyerProfileForm
        key={profile.verificationStatus}
        profile={profile}
        practiceAreas={practiceAreas}
        onSaved={handleProfileChange}
      />

      {/* grid-cols-1 = minmax(0, 1fr): without it the single mobile column
          grows to the widest document row and overflows the screen. */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <LawyerExperienceSection profile={profile} onChange={handleProfileChange} />
        <LawyerDocumentSection profile={profile} onChanged={loadProfile} />
      </div>

      {/* Keyed by the request and its status so the draft's inputs re-sync
          whenever the request is created, submitted or decided. */}
      <LawyerCredentialUpdateSection
        key={`${profile.credentialUpdate?.id}-${profile.credentialUpdate?.status}`}
        profile={profile}
        practiceAreas={practiceAreas}
        onChange={handleProfileChange}
      />
    </div>
  );
}
