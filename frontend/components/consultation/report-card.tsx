"use client";

import { useTranslation } from "@/hooks/use-translation";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { REPORT_CATEGORY_LABEL, REPORT_STATUS_CLASS, REPORT_STATUS_LABEL } from "@/lib/report";
import { cn } from "@/lib/utils";
import type { ConsultationReport } from "@/types/report";

// A report or dispute with where it stands and, once decided, the admin's
// answer (and the refund of an upheld dispute).
export function ReportCard({ report }: { report: ConsultationReport }) {
  const { t, locale } = useTranslation();
  return (
    <div
      className={cn(
        "space-y-2 rounded-lg border p-4",
        // A dispute is about money back: tinted, so it never reads as a report.
        report.category === "dispute_refund" && "border-destructive/20 bg-destructive/5",
      )}
      data-testid="consultation-report"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">{t(REPORT_CATEGORY_LABEL[report.category])}</span>
        <span
          className={cn(
            "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium",
            REPORT_STATUS_CLASS[report.status],
          )}
        >
          {t(REPORT_STATUS_LABEL[report.status])}
        </span>
        <span className="text-xs text-muted-foreground">{formatDateTime(report.createdAt, locale)}</span>
      </div>
      <p className="text-sm whitespace-pre-line text-muted-foreground">{report.description}</p>
      {report.adminNote && (
        <div className="rounded-md bg-muted/60 px-3 py-2 text-sm">
          <p className="text-xs font-medium text-muted-foreground">{t("report.adminAnswer")}</p>
          <p className="mt-0.5 whitespace-pre-line">{report.adminNote}</p>
          {report.refundAmount !== null && (
            <p className="mt-1 font-medium text-emerald-700 dark:text-emerald-300">
              {interpolate(t("report.refunded"), { amount: formatVnd(report.refundAmount, locale) })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
