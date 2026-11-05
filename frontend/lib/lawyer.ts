import type { TranslationKey } from "@/lib/i18n/translations";
import type { Locale } from "@/store/locale-store";
import type {
  ExperienceType,
  LawyerDocumentType,
  LawyerExperience,
  ProfileRequirement,
  VerificationRequestStatus,
} from "@/types/lawyer";
import type { PracticeAreaSummary } from "@/types/practice-area";

// Shared by the lawyer's own pages (/lawyer) and the admin review pages, so
// both describe statuses, documents and requirements the same way.

// Keyed by the request status, which covers the profile's own statuses too
// (VerificationStatus is a subset).
export const VERIFICATION_STATUS_LABEL: Record<VerificationRequestStatus, TranslationKey> = {
  draft: "lawyerStatus.draft",
  pending: "lawyerStatus.pending",
  approved: "lawyerStatus.approved",
  rejected: "lawyerStatus.rejected",
  cancelled: "lawyerStatus.cancelled",
};

export const VERIFICATION_STATUS_BADGE_CLASS: Record<VerificationRequestStatus, string> = {
  draft: "border-border bg-muted text-muted-foreground",
  pending:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300",
  approved:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300",
  rejected:
    "border-destructive/25 bg-destructive/10 text-destructive",
  cancelled: "border-border bg-muted text-muted-foreground",
};

export const DOCUMENT_TYPES: LawyerDocumentType[] = [
  "license",
  "bar_card",
  "id_card",
  "degree",
  "other",
];

// Must match REQUIRED_DOCUMENT_TYPES in the backend's
// lawyer-verification.rules.ts.
export const REQUIRED_DOCUMENT_TYPES: LawyerDocumentType[] = [
  "license",
  "bar_card",
];

export const DOCUMENT_TYPE_LABEL: Record<LawyerDocumentType, TranslationKey> = {
  license: "lawyerDocuments.typeLicense",
  bar_card: "lawyerDocuments.typeBarCard",
  id_card: "lawyerDocuments.typeIdCard",
  degree: "lawyerDocuments.typeDegree",
  other: "lawyerDocuments.typeOther",
};

export const EXPERIENCE_TYPE_LABEL: Record<ExperienceType, TranslationKey> = {
  education: "lawyerExperience.typeEducation",
  work: "lawyerExperience.typeWork",
};

export const REQUIREMENT_LABEL: Record<ProfileRequirement, TranslationKey> = {
  bio: "lawyerRequirement.bio",
  yearsOfExperience: "lawyerRequirement.yearsOfExperience",
  licenseNumber: "lawyerRequirement.licenseNumber",
  barAssociation: "lawyerRequirement.barAssociation",
  practiceAreas: "lawyerRequirement.practiceAreas",
  licenseDocument: "lawyerRequirement.licenseDocument",
  barCardDocument: "lawyerRequirement.barCardDocument",
};

// Must match the backend's limits (LawyerDocumentService).
export const DOCUMENT_ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";
export const DOCUMENT_MAX_SIZE_BYTES = 10 * 1024 * 1024;

export function practiceAreaName(
  area: Pick<PracticeAreaSummary, "name" | "nameEn">,
  locale: Locale,
): string {
  return locale === "en" ? area.nameEn : area.name;
}

export function formatDate(value: string | null | undefined, locale: Locale): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN").format(date);
}

export function formatDateTime(
  value: string | null | undefined,
  locale: Locale,
): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

// "01/09/2012 – 30/06/2016", or "… – <presentLabel>" while ongoing; null
// when the entry has no dates at all.
export function formatExperiencePeriod(
  experience: Pick<LawyerExperience, "fromDate" | "toDate">,
  locale: Locale,
  presentLabel: string,
): string | null {
  if (!experience.fromDate && !experience.toDate) return null;
  const from = formatDate(experience.fromDate, locale);
  const to = experience.toDate ? formatDate(experience.toDate, locale) : presentLabel;
  return `${from} – ${to}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Document URLs are signed per request and expire after 5 minutes, so they
// are fetched on click. Browsers block window.open() after an await (the
// click's user activation is gone), so the tab is opened synchronously
// first and pointed at the URL once it arrives.
export async function openSignedUrl(getUrl: () => Promise<string>): Promise<void> {
  const tab = window.open("about:blank", "_blank");
  try {
    const url = await getUrl();
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.href = url;
    }
  } catch (err) {
    tab?.close();
    throw err;
  }
}
