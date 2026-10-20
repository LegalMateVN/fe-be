"use client";

import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import { VerificationStatusBadge } from "@/components/lawyer/verification-status-badge";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/lib/i18n/translations";
import { formatDateTime, REQUIREMENT_LABEL } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import type {
  MyLawyerProfile,
  ProfileRequirement,
  VerificationStatus,
} from "@/types/lawyer";

const STATUS_DESCRIPTION: Record<VerificationStatus, TranslationKey> = {
  draft: "lawyerHome.statusDraftDescription",
  pending: "lawyerHome.statusPendingDescription",
  approved: "lawyerHome.statusApprovedDescription",
  rejected: "lawyerHome.statusRejectedDescription",
};

const STATUS_ICON: Record<VerificationStatus, React.ReactNode> = {
  draft: <Circle className="size-5 text-muted-foreground" />,
  pending: <Clock className="size-5 text-amber-600" />,
  approved: <ShieldCheck className="size-5 text-emerald-600" />,
  rejected: <XCircle className="size-5 text-destructive" />,
};

const ALL_REQUIREMENTS = Object.keys(REQUIREMENT_LABEL) as ProfileRequirement[];

interface LawyerStatusBannerProps {
  profile: MyLawyerProfile;
  isSubmitting: boolean;
  submitError: string | null;
  onSubmit: () => void;
}

export function LawyerStatusBanner({
  profile,
  isSubmitting,
  submitError,
  onSubmit,
}: LawyerStatusBannerProps) {
  const { t, locale } = useTranslation();
  const status = profile.verificationStatus;
  const missing = new Set(profile.missingRequirements);
  const canSubmit = profile.permissions.canSubmitForReview;
  const showChecklist = status === "draft" || status === "rejected";

  return (
    <section
      data-testid="lawyer-status-banner"
      className="rounded-lg border bg-card p-5 shadow-sm"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3">
          <div className="mt-0.5 shrink-0">{STATUS_ICON[status]}</div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">
                {t("lawyerHome.statusTitle")}
              </h2>
              <VerificationStatusBadge status={status} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {t(STATUS_DESCRIPTION[status])}
            </p>
            {status === "pending" && profile.submittedAt && (
              <p className="mt-1 text-xs text-muted-foreground">
                {t("lawyerHome.submittedAt")}{" "}
                {formatDateTime(profile.submittedAt, locale)}
              </p>
            )}
          </div>
        </div>

        {canSubmit && (
          <Button
            onClick={onSubmit}
            disabled={isSubmitting || missing.size > 0}
            className="h-10 w-full shrink-0 sm:w-auto"
          >
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
            {status === "rejected"
              ? t("lawyerHome.resubmitButton")
              : t("lawyerHome.submitButton")}
          </Button>
        )}
      </div>

      {status === "rejected" && profile.rejectionReason && (
        <div className="mt-4 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
          <span className="font-medium">{t("lawyerHome.rejectionReason")}</span>{" "}
          {profile.rejectionReason}
        </div>
      )}

      {submitError && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {submitError}
        </div>
      )}

      {showChecklist && (
        <div className="mt-4 border-t pt-4">
          <p className="mb-2 text-sm font-medium">
            {missing.size > 0
              ? t("lawyerHome.checklistTitle")
              : t("lawyerHome.checklistComplete")}
          </p>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {ALL_REQUIREMENTS.map((requirement) => {
              const isDone = !missing.has(requirement);
              return (
                <li
                  key={requirement}
                  data-testid={`requirement-${requirement}`}
                  data-done={isDone}
                  className={cn(
                    "flex items-center gap-2 text-sm",
                    isDone ? "text-muted-foreground" : "text-foreground",
                  )}
                >
                  {isDone ? (
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="size-4 shrink-0 text-muted-foreground" />
                  )}
                  {t(REQUIREMENT_LABEL[requirement])}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
