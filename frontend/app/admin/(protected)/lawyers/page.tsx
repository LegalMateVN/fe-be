"use client";

import { AlertCircle, ChevronRight, Loader2, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ExportExcelButton } from "@/components/export/export-excel-button";
import { VerificationStatusBadge } from "@/components/lawyer/verification-status-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useExcelExport } from "@/hooks/use-excel-export";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import type { TranslationKey } from "@/lib/i18n/translations";
import { lawyersReport } from "@/lib/excel-reports/lawyers";
import { formatDate, practiceAreaName } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import * as lawyerAdminService from "@/services/lawyer-admin.service";
import type { LawyerAdminListItem, VerificationStatus } from "@/types/lawyer";

const SEARCH_DEBOUNCE_MS = 500;
const COLUMN_COUNT = 6;

// "updates" = approved lawyers with a credential update waiting for review.
type StatusTab = VerificationStatus | "updates" | "all";

// The review queues first — they're what the admin comes here for.
const STATUS_TABS: { value: StatusTab; label: TranslationKey }[] = [
  { value: "pending", label: "lawyerStatus.pending" },
  { value: "updates", label: "adminLawyers.tabUpdates" },
  { value: "approved", label: "lawyerStatus.approved" },
  { value: "rejected", label: "lawyerStatus.rejected" },
  { value: "draft", label: "lawyerStatus.draft" },
  { value: "all", label: "common.all" },
];

export default function LawyersManagementPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("adminLawyers.title")} · LegalMateVN Admin`);
  const [statusTab, setStatusTab] = useState<StatusTab>("pending");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const normalizedSearch = debouncedSearch.trim();
  const exportExcel = useExcelExport();

  const fetchLawyers = ({ page, limit }: { page: number; limit: number }) =>
    lawyerAdminService.getLawyers({
      page,
      limit,
      verificationStatus:
        statusTab === "all" || statusTab === "updates" ? undefined : statusTab,
      pendingCredentialUpdate: statusTab === "updates" || undefined,
      search: normalizedSearch || undefined,
    });

  const {
    items: lawyers,
    meta,
    page,
    limit,
    setPage,
    isLoading,
    error,
  } = usePaginatedQuery<LawyerAdminListItem>({
    queryFn: fetchLawyers,
    deps: [statusTab, normalizedSearch],
  });

  // The pending tab is sorted oldest submission first by the backend, so
  // its date column is the submission date; other tabs show registration.
  const dateColumnLabel =
    statusTab === "pending"
      ? t("adminLawyers.colSubmittedAt")
      : t("adminLawyers.colRegisteredAt");

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("adminLawyers.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("adminLawyers.subtitle")}
          </p>
        </div>
        <ExportExcelButton
          onExport={async () =>
            exportExcel(
              await lawyersReport(t, locale, fetchLawyers, {
                tabLabel:
                  statusTab === "all"
                    ? null
                    : (STATUS_TABS.find((tab) => tab.value === statusTab)
                        ?.label ?? null),
                search: normalizedSearch,
              }),
            )
          }
        />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div
          role="tablist"
          className="inline-flex flex-wrap gap-1 rounded-lg border bg-card p-1"
        >
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={statusTab === tab.value}
              onClick={() => setStatusTab(tab.value)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm transition-colors",
                statusTab === tab.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {t(tab.label)}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => e.preventDefault()}
          className="relative min-w-55 max-w-sm flex-1"
        >
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("adminLawyers.searchPlaceholder")}
            className="pl-9"
          />
        </form>
      </div>

      {error ? (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
          <AlertCircle className="size-5" />{" "}
          {getApiErrorMessage(error) || t("adminLawyers.fetchError")}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("adminLawyers.colLawyer")}</TableHead>
              <TableHead>{t("adminLawyers.colLicense")}</TableHead>
              <TableHead>{t("adminLawyers.colPracticeAreas")}</TableHead>
              <TableHead>{t("common.statusLabel")}</TableHead>
              <TableHead>{dateColumnLabel}</TableHead>
              <TableHead className="text-right">{t("common.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={COLUMN_COUNT} className="py-12 text-center">
                  <Loader2 className="mx-auto mb-2 size-6 animate-spin text-primary" />
                  {t("adminLawyers.loading")}
                </TableCell>
              </TableRow>
            ) : lawyers.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={COLUMN_COUNT}
                  className="py-12 text-center text-muted-foreground"
                >
                  {normalizedSearch
                    ? t("adminLawyers.noSearchResults")
                    : statusTab === "pending" || statusTab === "updates"
                      ? t("adminLawyers.emptyPending")
                      : t("adminLawyers.empty")}
                </TableCell>
              </TableRow>
            ) : (
              lawyers.map((lawyer) => (
                <TableRow key={lawyer.id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <Avatar className="size-7">
                        {lawyer.user.avatarUrl && (
                          <AvatarImage src={lawyer.user.avatarUrl} alt={lawyer.user.name} />
                        )}
                        <AvatarFallback className="bg-primary text-xs font-bold text-primary-foreground">
                          {lawyer.user.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="truncate font-medium">{lawyer.user.name}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          {lawyer.user.email}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {lawyer.licenseNumber || "-"}
                  </TableCell>
                  <TableCell className="max-w-56 whitespace-normal text-sm">
                    {lawyer.practiceAreas.length > 0
                      ? lawyer.practiceAreas
                          .map((area) => practiceAreaName(area, locale))
                          .join(", ")
                      : "-"}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col items-start gap-1">
                      <VerificationStatusBadge status={lawyer.verificationStatus} />
                      {lawyer.hasPendingCredentialUpdate && (
                        <Badge
                          variant="outline"
                          className="border-amber-200 bg-amber-50 text-[11px] text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
                        >
                          {t("adminLawyers.pendingUpdateBadge")}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {formatDate(
                      statusTab === "pending" ? lawyer.submittedAt : lawyer.createdAt,
                      locale,
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Link
                      href={`/admin/lawyers/${lawyer.id}`}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      {lawyer.verificationStatus === "pending" ||
                      lawyer.hasPendingCredentialUpdate
                        ? t("adminLawyers.reviewButton")
                        : t("adminLawyers.viewButton")}
                      <ChevronRight className="size-3.5" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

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
