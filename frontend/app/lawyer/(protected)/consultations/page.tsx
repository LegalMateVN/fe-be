"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useCallback, useState } from "react";

import { ConsultationRow } from "@/components/consultation/consultation-row";
import { AvailabilityToggle } from "@/components/lawyer/availability-toggle";
import { Pagination } from "@/components/ui/pagination";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { formatConsultationTime, personName } from "@/lib/consultation";
import type { TranslationKey } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import { getLawyerConsultations } from "@/services/consultation.service";
import type { LawyerConsultationTab } from "@/types/consultation";

const TABS: { value: LawyerConsultationTab; label: TranslationKey; empty: TranslationKey }[] = [
  { value: "requests", label: "lawyerConsultations.tabRequests", empty: "lawyerConsultations.emptyRequests" },
  { value: "upcoming", label: "lawyerConsultations.tabUpcoming", empty: "lawyerConsultations.emptyUpcoming" },
  {
    value: "in_progress",
    label: "lawyerConsultations.tabInProgress",
    empty: "lawyerConsultations.emptyInProgress",
  },
  {
    value: "awaiting_summary",
    label: "lawyerConsultations.tabAwaitingSummary",
    empty: "lawyerConsultations.emptyAwaitingSummary",
  },
  { value: "past", label: "lawyerConsultations.tabPast", empty: "lawyerConsultations.emptyPast" },
];

// The lawyer's consultations: requests to answer (the one expiring first
// on top), what's coming, what is running now (as the client's tabs), the
// outcomes still to send (the longest-waiting first), and the history.
export default function LawyerConsultationsPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("lawyerConsultations.title")} · LegalMateVN`);
  const [tab, setTab] = useState<LawyerConsultationTab>("requests");

  const queryFn = useCallback(
    (params: { page: number; limit: number }) => getLawyerConsultations({ ...params, tab }),
    [tab],
  );
  const { items, meta, page, limit, setPage, isLoading, error } = usePaginatedQuery({
    queryFn,
    deps: [tab],
  });
  const current = TABS.find((item) => item.value === tab)!;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("lawyerConsultations.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("lawyerConsultations.subtitle")}</p>
      </div>

      <AvailabilityToggle />

      <div role="tablist" className="inline-flex flex-wrap gap-1 rounded-lg border bg-card p-1">
        {TABS.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={tab === item.value}
            onClick={() => setTab(item.value)}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm transition-colors",
              tab === item.value
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {t(item.label)}
          </button>
        ))}
      </div>

      <section className="rounded-lg border bg-card shadow-sm">
        {error ? (
          <p className="flex items-center gap-2 p-5 text-sm text-destructive">
            <AlertCircle className="size-5" />
            {getApiErrorMessage(error) || t("consultations.loadError")}
          </p>
        ) : isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            {t("consultations.loading")}
          </div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">{t(current.empty)}</p>
        ) : (
          <ul className="divide-y">
            {items.map((item) => (
              <ConsultationRow
                key={item.slug}
                href={`/lawyer/consultations/${item.slug}`}
                name={personName(item.client, t)}
                avatarUrl={item.client.avatarUrl}
                serviceName={item.serviceName}
                time={formatConsultationTime(item.startAt, item.endAt, locale)}
                status={item.status}
                amountLabel={t("lawyerConsultations.earning")}
                amount={formatVnd(item.lawyerEarning, locale)}
                note={
                  item.status === "requested" ? (
                    <span className="font-medium text-amber-700 dark:text-amber-300">
                      {t("lawyerConsultations.answerBy")} {formatDateTime(item.respondBy, locale)}
                    </span>
                  ) : undefined
                }
              />
            ))}
          </ul>
        )}
      </section>

      {meta && meta.total > 0 && (
        <Pagination
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          limit={limit}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
