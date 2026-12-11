"use client";

import { AlertCircle, AlertTriangle, CalendarClock, Loader2, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";

import { ExportExcelButton } from "@/components/export/export-excel-button";
import { AdminPersonText } from "@/components/consultation/admin-person-text";
import { ConsultationStatusBadge } from "@/components/consultation/consultation-status-badge";
import { SettlementStatusBadge } from "@/components/consultation/settlement-status-badge";
import { StatusNotice } from "@/components/consultation/consultation-detail-parts";
import { FilterSelect } from "@/components/ui/filter-select";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { useExcelExport } from "@/hooks/use-excel-export";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { consultationsReport } from "@/lib/excel-reports/consultations";
import { getApiErrorMessage, logStoreError } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import {
  CONSULTATION_STATUS_LABEL,
  SETTLEMENT_STATUS_LABEL,
  formatConsultationTime,
} from "@/lib/consultation";
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import * as consultationService from "@/services/consultation.service";
import type {
  AdminConsultation,
  AdminConsultationTab,
  ConsultationMode,
  ConsultationStatus,
  SettlementStatus,
} from "@/types/consultation";

const TABS: { value: AdminConsultationTab; label: TranslationKey }[] = [
  { value: "all", label: "adminConsultations.tabAll" },
  { value: "overdue", label: "adminConsultations.tabOverdue" },
];

const STATUSES = Object.keys(CONSULTATION_STATUS_LABEL) as ConsultationStatus[];
const SETTLEMENTS = Object.keys(SETTLEMENT_STATUS_LABEL) as SettlementStatus[];
const MODES: { value: ConsultationMode; label: TranslationKey }[] = [
  { value: "scheduled", label: "lawyerPage.modeScheduled" },
  { value: "instant", label: "lawyerPage.modeInstant" },
];

export default function AdminConsultationsPage() {
  // useSearchParams needs a Suspense boundary for the static build.
  return (
    <Suspense fallback={null}>
      <AdminConsultationsContent />
    </Suspense>
  );
}

// Every consultation, read-only (phase2-data-model.md §7). The overdue tab
// is the queue of consultations whose time is up with no outcome; the
// finance screen links straight to it (?tab=overdue).
function AdminConsultationsContent() {
  const { t } = useTranslation();
  useDocumentTitle(`${t("adminConsultations.title")} · LegalMateVN Admin`);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab: AdminConsultationTab = searchParams.get("tab") === "overdue" ? "overdue" : "all";
  const [status, setStatus] = useState("all");
  const [settlement, setSettlement] = useState("all");
  const [mode, setMode] = useState("all");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 400);
  const [overdueCount, setOverdueCount] = useState<number | null>(null);
  const exportExcel = useExcelExport();

  // In the URL, so Back from a consultation returns to the same tab.
  const setTab = (next: AdminConsultationTab) =>
    router.replace(next === "all" ? pathname : `${pathname}?tab=${next}`, { scroll: false });

  const queryFn = useCallback(
    (params: { page: number; limit: number }) =>
      consultationService.getAdminConsultations({
        ...params,
        tab,
        // An overdue consultation is in progress with its money held, so
        // those two filters only apply to the full list (and are hidden on
        // the other tab, where a leftover choice would empty it).
        status: tab === "overdue" || status === "all" ? undefined : (status as ConsultationStatus),
        settlementStatus:
          tab === "overdue" || settlement === "all" ? undefined : (settlement as SettlementStatus),
        mode: mode === "all" ? undefined : (mode as ConsultationMode),
        search: debouncedSearch || undefined,
      }),
    [tab, status, settlement, mode, debouncedSearch],
  );
  const { items, meta, page, limit, setPage, isLoading, error } = usePaginatedQuery({
    queryFn,
    deps: [tab, status, settlement, mode, debouncedSearch],
  });

  // The number on the overdue tab, whatever tab is open.
  useEffect(() => {
    consultationService
      .getAdminConsultations({ page: 1, limit: 1, tab: "overdue" })
      .then((result) => setOverdueCount(result.meta.total))
      .catch((err) => logStoreError("Failed to load overdue consultation count", err));
  }, [tab]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("adminConsultations.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("adminConsultations.subtitle")}</p>
        </div>
        <ExportExcelButton
          onExport={async () =>
            exportExcel(
              await consultationsReport(t, queryFn, {
                overdueOnly: tab === "overdue",
                status: status as ConsultationStatus | "all",
                settlement: settlement as SettlementStatus | "all",
                mode: mode as ConsultationMode | "all",
                search: debouncedSearch,
              }),
            )
          }
        />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="tablist" className="inline-flex flex-wrap gap-1 rounded-lg border bg-card p-1">
          {TABS.map((item) => (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={tab === item.value}
              onClick={() => setTab(item.value)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors",
                tab === item.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {t(item.label)}
              {item.value === "overdue" && !!overdueCount && (
                <span
                  data-testid="overdue-count"
                  className="rounded-full bg-amber-100 px-1.5 text-xs font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                >
                  {overdueCount}
                </span>
              )}
            </button>
          ))}
        </div>
        {tab === "all" && (
          <FilterSelect
            label={t("adminConsultations.status")}
            value={status}
            onValueChange={setStatus}
            className="w-44"
            options={[
              { value: "all", label: t("common.all") },
              ...STATUSES.map((item) => ({ value: item, label: t(CONSULTATION_STATUS_LABEL[item]) })),
            ]}
          />
        )}
        {tab === "all" && (
          <FilterSelect
            label={t("adminConsultations.settlementFilter")}
            value={settlement}
            onValueChange={setSettlement}
            className="w-52"
            options={[
              { value: "all", label: t("common.all") },
              ...SETTLEMENTS.map((item) => ({ value: item, label: t(SETTLEMENT_STATUS_LABEL[item]) })),
            ]}
          />
        )}
        <FilterSelect
          label={t("adminConsultations.mode")}
          value={mode}
          onValueChange={setMode}
          className="w-40"
          options={[
            { value: "all", label: t("common.all") },
            ...MODES.map((item) => ({ value: item.value, label: t(item.label) })),
          ]}
        />
        <div className="relative max-w-sm min-w-55 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("adminConsultations.searchPlaceholder")}
            className="pl-9"
          />
        </div>
      </div>
      {tab === "overdue" && (
        <div className="mb-4">
          <StatusNotice tone="waiting">{t("adminConsultations.overdueNotice")}</StatusNotice>
        </div>
      )}
      {meta && (
        <p className="mb-2 text-sm text-muted-foreground" aria-live="polite">
          {interpolate(t("adminConsultations.resultCount"), { count: meta.total })}
        </p>
      )}

      <section className="rounded-lg border bg-card shadow-sm">
        {error ? (
          <p className="flex items-center gap-2 p-5 text-sm text-destructive">
            <AlertCircle className="size-5" />
            {getApiErrorMessage(error) || t("adminConsultations.loadError")}
          </p>
        ) : isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            {t("adminConsultations.loading")}
          </div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t(tab === "overdue" ? "adminConsultations.emptyOverdue" : "adminConsultations.empty")}
          </p>
        ) : (
          <ul className="divide-y">
            {items.map((consultation) => (
              <AdminConsultationRow key={consultation.slug} consultation={consultation} />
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

function AdminConsultationRow({ consultation }: { consultation: AdminConsultation }) {
  const { t, locale } = useTranslation();
  return (
    <li>
      <Link
        href={`/admin/consultations/${consultation.slug}`}
        data-testid="admin-consultation"
        className="flex flex-col gap-2 px-5 py-4 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:gap-4"
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">{consultation.serviceName}</span>
            <ConsultationStatusBadge status={consultation.status} />
            <SettlementStatusBadge status={consultation.settlementStatus} />
            {consultation.mode === "instant" && (
              <span className="text-xs text-muted-foreground">{t("lawyerPage.modeInstant")}</span>
            )}
          </div>
          <p className="text-xs break-words text-muted-foreground">
            <AdminPersonText person={consultation.client} /> →{" "}
            <AdminPersonText person={consultation.lawyer} />
          </p>
          <p className="flex items-center gap-1.5 text-sm">
            <CalendarClock className="size-4 shrink-0 text-primary" />
            {formatConsultationTime(consultation.startAt, consultation.endAt, locale)}
          </p>
          {consultation.overdueSince && (
            <p className="flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-300">
              <AlertTriangle className="size-3.5" />
              {t("adminConsultations.overdueRow")}
            </p>
          )}
        </div>
        <p className="font-semibold tabular-nums sm:text-right">{formatVnd(consultation.price, locale)}</p>
      </Link>
    </li>
  );
}
