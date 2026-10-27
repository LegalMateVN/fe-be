import type { TranslationKey } from "@/lib/i18n/translations";
import type { ReportCategory, ReportStatus } from "@/types/report";

export const REPORT_CATEGORY_LABEL: Record<ReportCategory, TranslationKey> = {
  misconduct: "report.category.misconduct",
  quality: "report.category.quality",
  dispute_refund: "report.category.dispute",
  other: "report.category.other",
};

export const REPORT_STATUS_LABEL: Record<ReportStatus, TranslationKey> = {
  open: "report.status.open",
  reviewing: "report.status.reviewing",
  resolved: "report.status.resolved",
  dismissed: "report.status.dismissed",
};

export const REPORT_STATUS_CLASS: Record<ReportStatus, string> = {
  open: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  reviewing: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  resolved: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  dismissed: "bg-muted text-muted-foreground",
};

// Same limits as the backend's CreateReportDto.
export const MIN_REPORT_DESCRIPTION_LENGTH = 20;
export const MAX_REPORT_DESCRIPTION_LENGTH = 2000;
