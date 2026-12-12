"use client";

import { AlertCircle, CalendarPlus, Loader2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";

import { ConsultationRow } from "@/components/consultation/consultation-row";
import { RequireClient } from "@/components/consultation/require-client";
import { lawyersHref } from "@/components/site/site-header";
import { buttonVariants } from "@/components/ui/button";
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
import { getMyConsultations } from "@/services/consultation.service";
import type { ClientConsultationTab } from "@/types/consultation";

const TABS: { value: ClientConsultationTab; label: TranslationKey; empty: TranslationKey }[] = [
  { value: "upcoming", label: "consultations.tabUpcoming", empty: "consultations.emptyUpcoming" },
  { value: "in_progress", label: "consultations.tabInProgress", empty: "consultations.emptyInProgress" },
  {
    value: "awaiting_summary",
    label: "consultations.tabAwaitingSummary",
    empty: "consultations.emptyAwaitingSummary",
  },
  { value: "past", label: "consultations.tabPast", empty: "consultations.emptyPast" },
];

// "Lịch hẹn của tôi" for clients: what's coming (soonest first), what's on
// right now, what is over with the outcome still to come, and what's
// finished (the one that ended last first).
export default function MyConsultationsPage() {
  return (
    <RequireClient>
      <div className="bg-muted/40 text-foreground">
        {/* Extra bottom room on phones so the floating AI button doesn't
            sit on the pagination. */}
        <div className="mx-auto w-full max-w-4xl px-4 pt-6 pb-24 sm:px-6 sm:pb-6 lg:px-8">
          <MyConsultations />
        </div>
      </div>
    </RequireClient>
  );
}

function MyConsultations() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("consultations.title")} · LegalMateVN`);
  const [tab, setTab] = useState<ClientConsultationTab>("upcoming");

  const queryFn = useCallback(
    (params: { page: number; limit: number }) => getMyConsultations({ ...params, tab }),
    [tab],
  );
  const { items, meta, page, limit, setPage, isLoading, error } = usePaginatedQuery({
    queryFn,
    deps: [tab],
  });
  const current = TABS.find((item) => item.value === tab)!;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("consultations.title")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("consultations.subtitle")}</p>
        </div>
        <Link href={lawyersHref()} className={cn(buttonVariants(), "h-10 w-full sm:w-auto")}>
          <CalendarPlus className="size-4" />
          {t("consultations.bookCta")}
        </Link>
      </div>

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
                href={`/consultations/${item.slug}`}
                name={personName(item.lawyer, t)}
                avatarUrl={item.lawyer.avatarUrl}
                serviceName={item.serviceName}
                time={formatConsultationTime(item.startAt, item.endAt, locale)}
                status={item.status}
                amountLabel={t("consultations.price")}
                amount={formatVnd(item.paidAmount, locale)}
                note={
                  item.status === "requested"
                    ? `${t("consultations.waitingUntil")} ${formatDateTime(item.respondBy, locale)}`
                    : undefined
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
