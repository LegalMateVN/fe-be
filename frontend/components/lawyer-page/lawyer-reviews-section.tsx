"use client";

import { BadgeCheck, Loader2, MessageSquareQuote, MessageSquareText, Star } from "lucide-react";
import { useEffect, useState } from "react";

import { SectionHeading, nameInitials } from "@/components/home/home-shared";
import { CHANNEL_ICONS } from "@/components/lawyer-page/lawyer-page-details";
import { StarRating } from "@/components/lawyer-page/star-rating";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/filter-select";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/use-translation";
import { formatDate } from "@/lib/lawyer";
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import { getLawyerReviews } from "@/services/lawyer-directory.service";
import type { LawyerPublicProfile, LawyerPublicReview } from "@/types/lawyer";
import type { ReviewListQuery, ReviewSort } from "@/types/review";

const PAGE_SIZE = 6;

const SORTS: { value: ReviewSort; label: TranslationKey }[] = [
  { value: "newest", label: "review.sortNewest" },
  { value: "highest", label: "review.sortHighest" },
  { value: "lowest", label: "review.sortLowest" },
];

interface ReviewFilters {
  rating: number | null;
  withComment: boolean;
  sort: ReviewSort;
}

const NO_FILTERS: ReviewFilters = { rating: null, withComment: false, sort: "newest" };

// Narrowed, as opposed to only re-ordered.
function isFiltered(filters: ReviewFilters): boolean {
  return filters.rating !== null || filters.withComment;
}

function toQuery(filters: ReviewFilters): ReviewListQuery {
  return {
    rating: filters.rating ?? undefined,
    withComment: filters.withComment || undefined,
    sort: filters.sort,
  };
}

type ReviewsState =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ready";
      items: LawyerPublicReview[];
      page: number;
      totalPages: number;
      total: number;
      loadingMore: boolean;
    };

// Takes the place of the sample page's "related news": the summary comes
// from the profile (counters + per-star breakdown), the list is paged and
// can be narrowed to a number of stars or to reviews with a comment —
// also by clicking a row of the breakdown.
export function LawyerReviewsSection({ lawyer }: { lawyer: LawyerPublicProfile }) {
  const { t } = useTranslation();
  const [reloadKey, setReloadKey] = useState(0);
  const [filters, setFilters] = useState<ReviewFilters>(NO_FILTERS);
  const requestKey = `${lawyer.slug}#${reloadKey}#${JSON.stringify(filters)}`;
  const [result, setResult] = useState<{ key: string; state: ReviewsState } | null>(null);
  const state: ReviewsState =
    result && result.key === requestKey ? result.state : { status: "loading" };

  useEffect(() => {
    if (lawyer.reviewCount === 0) return;
    let cancelled = false;
    getLawyerReviews(lawyer.slug, { page: 1, limit: PAGE_SIZE, ...toQuery(filters) })
      .then(({ items, meta }) => {
        if (cancelled) return;
        setResult({
          key: requestKey,
          state: {
            status: "ready",
            items,
            page: 1,
            totalPages: meta.totalPages,
            total: meta.total,
            loadingMore: false,
          },
        });
      })
      .catch(() => {
        if (!cancelled) setResult({ key: requestKey, state: { status: "error" } });
      });
    return () => {
      cancelled = true;
    };
    // requestKey already covers the slug, reloadKey and the filters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey, lawyer.reviewCount]);

  const loadMore = async () => {
    if (state.status !== "ready" || state.loadingMore) return;
    setResult({ key: requestKey, state: { ...state, loadingMore: true } });
    try {
      const { items, meta } = await getLawyerReviews(lawyer.slug, {
        page: state.page + 1,
        limit: PAGE_SIZE,
        ...toQuery(filters),
      });
      setResult({
        key: requestKey,
        state: {
          status: "ready",
          items: [...state.items, ...items],
          page: state.page + 1,
          totalPages: meta.totalPages,
          total: meta.total,
          loadingMore: false,
        },
      });
    } catch {
      setResult({ key: requestKey, state: { ...state, loadingMore: false } });
    }
  };

  return (
    <section id="reviews" className="scroll-mt-20 border-t border-border py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHeading
          align="left"
          eyebrow={t("lawyerPage.reviewsEyebrow")}
          title={t("lawyerPage.reviewsTitle")}
        />

        {lawyer.reviewCount === 0 ? (
          <div className="mt-8 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
            <MessageSquareQuote className="size-10 text-muted-foreground/50" />
            <p className="max-w-md text-muted-foreground">{t("lawyerPage.reviewsEmpty")}</p>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-[320px_1fr] lg:items-start">
            <RatingSummary
              lawyer={lawyer}
              rating={filters.rating}
              onRatingChange={(rating) => setFilters({ ...filters, rating })}
            />

            <div>
              <ReviewFilterBar lawyer={lawyer} filters={filters} onChange={setFilters} />
              {isFiltered(filters) && state.status === "ready" && state.items.length > 0 && (
                <p className="mb-4 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground" aria-live="polite">
                  {interpolate(
                    t(filters.rating === null ? "review.filteredCount" : "review.filteredCountStars"),
                    { count: state.total, n: filters.rating },
                  )}
                  <button
                    type="button"
                    onClick={() => setFilters({ ...NO_FILTERS, sort: filters.sort })}
                    className="font-medium text-primary hover:underline"
                  >
                    {t("lawyerSearch.clearFilters")}
                  </button>
                </p>
              )}
              {state.status === "loading" && (
                <div className="grid gap-4 md:grid-cols-2">
                  {Array.from({ length: 4 }, (_, i) => (
                    <Skeleton key={i} className="h-40 rounded-2xl" />
                  ))}
                </div>
              )}
              {state.status === "error" && (
                <div className="flex flex-col items-center gap-3 py-10 text-center">
                  <p className="text-muted-foreground">{t("lawyerPage.reviewsError")}</p>
                  <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}>
                    {t("home.retry")}
                  </Button>
                </div>
              )}
              {state.status === "ready" && state.items.length === 0 && (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-10 text-center">
                  <p className="text-muted-foreground">{t("review.filterEmpty")}</p>
                  <Button variant="outline" onClick={() => setFilters(NO_FILTERS)}>
                    {t("lawyerSearch.clearFilters")}
                  </Button>
                </div>
              )}
              {state.status === "ready" && state.items.length > 0 && (
                <>
                  <div className="grid gap-4 md:grid-cols-2" data-testid="public-reviews">
                    {state.items.map((review) => (
                      <ReviewCard key={review.id} review={review} />
                    ))}
                  </div>
                  {state.page < state.totalPages && (
                    <div className="mt-6 flex justify-center">
                      <Button variant="outline" onClick={loadMore} disabled={state.loadingMore}>
                        {state.loadingMore && <Loader2 className="animate-spin" />}
                        {t("lawyerPage.reviewsMore")}
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function ReviewFilterBar({
  lawyer,
  filters,
  onChange,
}: {
  lawyer: LawyerPublicProfile;
  filters: ReviewFilters;
  onChange: (filters: ReviewFilters) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <FilterSelect
        label={t("review.filterStars")}
        value={filters.rating === null ? "all" : String(filters.rating)}
        onValueChange={(value) =>
          onChange({ ...filters, rating: value === "all" ? null : Number(value) })
        }
        className={cn("w-40", filters.rating !== null && "border-primary bg-primary/5 text-primary")}
        options={[
          { value: "all", label: t("common.all") },
          ...([5, 4, 3, 2, 1] as const).map((star) => ({
            value: String(star),
            label: `${interpolate(t("lawyerPage.stars"), { n: star })} (${lawyer.ratingBreakdown[star]})`,
          })),
        ]}
      />
      <button
        type="button"
        aria-pressed={filters.withComment}
        onClick={() => onChange({ ...filters, withComment: !filters.withComment })}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors",
          filters.withComment
            ? "border-primary bg-primary/5 text-primary"
            : "border-border text-muted-foreground hover:text-foreground",
        )}
      >
        <MessageSquareText className="size-4" />
        {t("review.withComment")}
      </button>
      <FilterSelect
        label={t("review.sort")}
        value={filters.sort}
        onValueChange={(value) => onChange({ ...filters, sort: value as ReviewSort })}
        className="w-44 sm:ml-auto"
        options={SORTS.map((item) => ({ value: item.value, label: t(item.label) }))}
      />
    </div>
  );
}

// Each star row also filters the list to that number of stars (and back).
function RatingSummary({
  lawyer,
  rating,
  onRatingChange,
}: {
  lawyer: LawyerPublicProfile;
  rating: number | null;
  onRatingChange: (rating: number | null) => void;
}) {
  const { t } = useTranslation();
  const total = Object.values(lawyer.ratingBreakdown).reduce((sum, n) => sum + n, 0);
  return (
    <div className="rounded-2xl border border-border bg-card p-6 lg:sticky lg:top-20">
      <div className="flex items-end gap-3">
        <span className="text-5xl font-bold tracking-tight">{lawyer.avgRating.toFixed(1)}</span>
        <span className="pb-1.5 text-muted-foreground">/ 5</span>
      </div>
      <StarRating value={lawyer.avgRating} className="mt-2 text-xl" />
      <p className="mt-2 text-sm text-muted-foreground">
        {interpolate(t("lawyerPage.reviewsBasedOn"), { count: lawyer.reviewCount })}
      </p>
      <ul className="mt-5 space-y-2">
        {([5, 4, 3, 2, 1] as const).map((star) => {
          const count = lawyer.ratingBreakdown[star];
          const percent = total ? (count / total) * 100 : 0;
          return (
            <li key={star}>
              <button
                type="button"
                aria-pressed={rating === star}
                aria-label={interpolate(t("lawyerPage.stars"), { n: star })}
                disabled={count === 0}
                onClick={() => onRatingChange(rating === star ? null : star)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-md px-1 py-0.5 text-sm transition-colors enabled:hover:bg-muted",
                  rating === star && "bg-primary/10 ring-1 ring-primary",
                  rating !== null && rating !== star && "opacity-50",
                )}
              >
                <span className="flex w-8 items-center gap-0.5 tabular-nums">
                  {star}
                  <Star className="size-3.5 fill-amber-400 text-amber-400" />
                </span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-amber-400"
                    style={{ width: `${percent}%` }}
                  />
                </span>
                <span className="w-8 text-right text-muted-foreground tabular-nums">{count}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ReviewCard({ review }: { review: LawyerPublicReview }) {
  const { t, locale } = useTranslation();
  const name = review.reviewerName ?? t("lawyerPage.anonymous");
  const ChannelIcon = CHANNEL_ICONS[review.channel];
  return (
    <article className="flex flex-col rounded-2xl border border-border bg-card p-5">
      <div className="flex items-start gap-3">
        <Avatar className="size-10">
          <AvatarFallback className="bg-muted text-sm font-medium text-muted-foreground">
            {review.reviewerName ? nameInitials(review.reviewerName.replace(/\./g, "")) : "?"}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{name}</p>
          <p className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
            <BadgeCheck className="size-3.5" />
            {t("lawyerPage.verifiedConsultation")}
          </p>
        </div>
        <span className="shrink-0 text-xs text-muted-foreground">
          {formatDate(review.createdAt, locale)}
        </span>
      </div>
      <StarRating
        value={review.rating}
        className="mt-3 text-sm"
        label={interpolate(t("lawyerPage.stars"), { n: review.rating })}
      />
      {review.comment && (
        <p className="mt-2 text-sm leading-relaxed text-foreground/90">{review.comment}</p>
      )}
      <p className="mt-auto flex items-center gap-1.5 pt-3 text-xs text-muted-foreground">
        <ChannelIcon className="size-3.5 shrink-0" />
        <span className="truncate">{review.serviceName}</span>
      </p>
    </article>
  );
}
