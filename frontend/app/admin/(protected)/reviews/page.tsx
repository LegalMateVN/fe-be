"use client";

import { AlertCircle, Eye, EyeOff, Loader2, MessageSquareText, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";

import { ExportExcelButton } from "@/components/export/export-excel-button";
import { StarRating } from "@/components/lawyer-page/star-rating";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/filter-select";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { useExcelExport } from "@/hooks/use-excel-export";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { reviewsReport } from "@/lib/excel-reports/reviews";
import { getApiErrorMessage } from "@/lib/api-error";
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import { getAdminReviews, setReviewHidden } from "@/services/review-admin.service";
import type { AdminReview, ReviewAnonymity, ReviewSort, ReviewVisibility } from "@/types/review";

const TABS: { value: ReviewVisibility; label: TranslationKey }[] = [
  { value: "all", label: "adminReviews.tabAll" },
  { value: "visible", label: "adminReviews.tabVisible" },
  { value: "hidden", label: "adminReviews.tabHidden" },
];

const SORTS: { value: ReviewSort; label: TranslationKey }[] = [
  { value: "newest", label: "review.sortNewest" },
  { value: "highest", label: "review.sortHighest" },
  { value: "lowest", label: "review.sortLowest" },
];

// Moderation: every review with its real reviewer (anonymous ones too),
// and hiding the abusive ones from the profile and the lawyer's rating.
export default function AdminReviewsPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("adminReviews.title")} · LegalMateVN Admin`);
  const [visibility, setVisibility] = useState<ReviewVisibility>("all");
  const [rating, setRating] = useState("all");
  const [anonymity, setAnonymity] = useState<ReviewAnonymity>("all");
  const [withComment, setWithComment] = useState(false);
  const [sort, setSort] = useState<ReviewSort>("newest");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 400);
  const [confirming, setConfirming] = useState<AdminReview | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const exportExcel = useExcelExport();

  const queryFn = useCallback(
    (params: { page: number; limit: number }) =>
      getAdminReviews({
        ...params,
        visibility,
        anonymity,
        rating: rating === "all" ? undefined : Number(rating),
        withComment: withComment || undefined,
        sort,
        search: debouncedSearch || undefined,
      }),
    [visibility, anonymity, rating, withComment, sort, debouncedSearch],
  );
  const { items, meta, page, limit, setPage, isLoading, error, refetch } = usePaginatedQuery({
    queryFn,
    deps: [visibility, anonymity, rating, withComment, sort, debouncedSearch],
  });

  const handleConfirm = async () => {
    if (!confirming) return;
    setIsSaving(true);
    setActionError(null);
    try {
      await setReviewHidden(confirming.id, !confirming.isHidden);
      setConfirming(null);
      await refetch();
    } catch (err: unknown) {
      setActionError(getApiErrorMessage(err) || t("consultation.actionError"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("adminReviews.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("adminReviews.subtitle")}</p>
        </div>
        <ExportExcelButton
          onExport={async () =>
            exportExcel(
              await reviewsReport(t, queryFn, {
                visibility,
                rating,
                anonymity,
                withComment,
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
              aria-selected={visibility === tab.value}
              onClick={() => setVisibility(tab.value)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm transition-colors",
                visibility === tab.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {t(tab.label)}
            </button>
          ))}
        </div>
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

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <FilterSelect
          label={t("review.filterStars")}
          value={rating}
          onValueChange={setRating}
          className="w-36"
          options={[
            { value: "all", label: t("common.all") },
            ...[5, 4, 3, 2, 1].map((star) => ({
              value: String(star),
              label: interpolate(t("lawyerPage.stars"), { n: star }),
            })),
          ]}
        />
        <FilterSelect
          label={t("adminReviews.anonymity")}
          value={anonymity}
          onValueChange={(value) => setAnonymity(value as ReviewAnonymity)}
          className="w-40"
          options={[
            { value: "all", label: t("common.all") },
            { value: "anonymous", label: t("adminReviews.anonymous") },
            { value: "named", label: t("adminReviews.named") },
          ]}
        />
        <button
          type="button"
          aria-pressed={withComment}
          onClick={() => setWithComment(!withComment)}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors",
            withComment
              ? "border-primary bg-primary/5 text-primary"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          <MessageSquareText className="size-4" />
          {t("review.withComment")}
        </button>
        <FilterSelect
          label={t("review.sort")}
          value={sort}
          onValueChange={(value) => setSort(value as ReviewSort)}
          className="w-44 sm:ml-auto"
          options={SORTS.map((item) => ({ value: item.value, label: t(item.label) }))}
        />
      </div>
      {meta && (
        <p className="mb-2 text-sm text-muted-foreground" aria-live="polite">
          {interpolate(t("adminReviews.resultCount"), { count: meta.total })}
        </p>
      )}

      <section className="rounded-lg border bg-card shadow-sm">
        {error ? (
          <p className="flex items-center gap-2 p-5 text-sm text-destructive">
            <AlertCircle className="size-5" />
            {getApiErrorMessage(error) || t("adminReviews.loadError")}
          </p>
        ) : isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            {t("adminReviews.loading")}
          </div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">{t("adminReviews.empty")}</p>
        ) : (
          <ul className="divide-y">
            {items.map((review) => (
              <li
                key={review.id}
                data-testid="admin-review"
                className={cn("flex flex-col gap-3 px-5 py-4 sm:flex-row", review.isHidden && "bg-muted/40")}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StarRating value={review.rating} />
                    <span className="text-sm font-medium">{review.rating}/5</span>
                    {review.isHidden && (
                      <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs text-amber-700 dark:text-amber-300">
                        {t("adminReviews.hiddenBadge")}
                      </span>
                    )}
                    {review.isAnonymous && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        {t("review.anonymousBadge")}
                      </span>
                    )}
                  </div>
                  {review.comment ? (
                    <p className="text-sm whitespace-pre-line">{review.comment}</p>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">{t("adminReviews.noComment")}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {review.reviewer.isDeleted ? t("consultation.deletedAccount") : review.reviewer.name}
                    {" · "}
                    {review.reviewer.email}
                    {" → "}
                    <Link href={`/admin/lawyers/${review.lawyer.profileId}`} className="hover:text-primary">
                      {review.lawyer.name}
                    </Link>
                    {" · "}
                    {review.serviceName}
                    {" · "}
                    <span className="whitespace-nowrap">
                      {formatDateTime(review.createdAt, locale)}
                    </span>
                  </p>
                </div>
                <div className="shrink-0">
                  <Button
                    variant={review.isHidden ? "outline" : "destructive"}
                    size="sm"
                    onClick={() => {
                      setActionError(null);
                      setConfirming(review);
                    }}
                  >
                    {review.isHidden ? <Eye /> : <EyeOff />}
                    {t(review.isHidden ? "adminReviews.show" : "adminReviews.hide")}
                  </Button>
                </div>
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

      <AlertDialog open={confirming !== null} onOpenChange={(open) => !open && !isSaving && setConfirming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t(confirming?.isHidden ? "adminReviews.showTitle" : "adminReviews.hideTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t(confirming?.isHidden ? "adminReviews.showDescription" : "adminReviews.hideDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {actionError && <p className="text-sm text-destructive">{actionError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSaving}>{t("consultation.back")}</AlertDialogCancel>
            <AlertDialogAction disabled={isSaving} onClick={handleConfirm}>
              {isSaving && <Loader2 className="animate-spin" />}
              {t(confirming?.isHidden ? "adminReviews.show" : "adminReviews.hide")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
