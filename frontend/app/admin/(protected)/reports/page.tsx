"use client";

import { AlertCircle, Loader2, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";

import { ExportExcelButton } from "@/components/export/export-excel-button";
import { FilterSelect } from "@/components/ui/filter-select";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { useExcelExport } from "@/hooks/use-excel-export";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { reportsReport } from "@/lib/excel-reports/reports";
import { getApiErrorMessage } from "@/lib/api-error";
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { REPORT_CATEGORY_LABEL, REPORT_STATUS_CLASS, REPORT_STATUS_LABEL } from "@/lib/report";
import { cn } from "@/lib/utils";
import { getAdminReports } from "@/services/report.service";
import type { ReportCategory, ReportStatusFilter } from "@/types/report";

const TABS: { value: ReportStatusFilter; label: TranslationKey }[] = [
  { value: "open", label: "adminReports.tabOpen" },
  { value: "closed", label: "adminReports.tabClosed" },
];

const CATEGORIES: ReportCategory[] = ["dispute_refund", "misconduct", "quality", "other"];

// The reports and disputes queue: open ones oldest first, so nothing waits
// forever; each opens on its own page to decide.
export default function AdminReportsPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("adminReports.title")} · LegalMateVN Admin`);
  const [status, setStatus] = useState<ReportStatusFilter>("open");
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 400);
  const exportExcel = useExcelExport();

  const queryFn = useCallback(
    (params: { page: number; limit: number }) =>
      getAdminReports({
        ...params,
        status,
        category: category === "all" ? undefined : (category as ReportCategory),
        search: debouncedSearch || undefined,
      }),
    [status, category, debouncedSearch],
  );
  const { items, meta, page, limit, setPage, isLoading, error } = usePaginatedQuery({
    queryFn,
    deps: [status, category, debouncedSearch],
  });

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("adminReports.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("adminReports.subtitle")}</p>
        </div>
        <ExportExcelButton
          onExport={async () =>
            exportExcel(
              await reportsReport(t, queryFn, {
                status,
                category: category as ReportCategory | "all",
                search: debouncedSearch,
              }),
            )
          }
        />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="tablist" className="inline-flex flex-wrap gap-1 rounded-lg border bg-card p-1">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={status === tab.value}
              onClick={() => setStatus(tab.value)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm transition-colors",
                status === tab.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {t(tab.label)}
            </button>
          ))}
        </div>
        <FilterSelect
          label={t("adminReports.category")}
          value={category}
          onValueChange={setCategory}
          className="w-44"
          options={[
            { value: "all", label: t("common.all") },
            ...CATEGORIES.map((item) => ({ value: item, label: t(REPORT_CATEGORY_LABEL[item]) })),
          ]}
        />
        <div className="relative max-w-sm min-w-55 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("adminReviews.searchPlaceholder")}
            className="pl-9"
          />
        </div>
      </div>
      {meta && (
        <p className="mb-2 text-sm text-muted-foreground" aria-live="polite">
          {interpolate(t("adminReports.resultCount"), { count: meta.total })}
        </p>
      )}

      <section className="rounded-lg border bg-card shadow-sm">
        {error ? (
          <p className="flex items-center gap-2 p-5 text-sm text-destructive">
            <AlertCircle className="size-5" />
            {getApiErrorMessage(error) || t("adminReports.loadError")}
          </p>
        ) : isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            {t("adminReports.loading")}
          </div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t(status === "open" ? "adminReports.emptyOpen" : "adminReports.emptyClosed")}
          </p>
        ) : (
          <ul className="divide-y">
            {items.map((report) => (
              <li key={report.id}>
                <Link
                  href={`/admin/reports/${report.id}`}
                  data-testid="admin-report"
                  className="block space-y-1.5 px-5 py-4 transition-colors hover:bg-muted/50"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "text-sm font-semibold",
                        report.category === "dispute_refund" && "text-destructive",
                      )}
                    >
                      {t(REPORT_CATEGORY_LABEL[report.category])}
                    </span>
                    <span
                      className={cn(
                        "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium",
                        REPORT_STATUS_CLASS[report.status],
                      )}
                    >
                      {t(REPORT_STATUS_LABEL[report.status])}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatDateTime(report.createdAt, locale)}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-sm">{report.description}</p>
                  <p className="text-xs text-muted-foreground">
                    {report.reporter.name} · {report.reporter.email} → {report.lawyer.name} ·{" "}
                    {report.consultation.serviceName}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {meta && meta.total > 0 && (
        <div className="mt-4">
          <Pagination
            page={page}
            totalPages={meta.totalPages}
            total={meta.total}
            limit={limit}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
