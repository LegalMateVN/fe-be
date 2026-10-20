"use client";

import { BadgeCheck, Loader2, MessageSquareQuote, Star } from "lucide-react";
import { useEffect, useState } from "react";

import { SectionHeading, nameInitials } from "@/components/home/home-shared";
import { CHANNEL_ICONS } from "@/components/lawyer-page/lawyer-page-details";
import { StarRating } from "@/components/lawyer-page/star-rating";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/use-translation";
import { formatDate } from "@/lib/lawyer";
import { interpolate } from "@/lib/i18n/translations";
import { getLawyerReviews } from "@/services/lawyer-directory.service";
import type { LawyerPublicProfile, LawyerPublicReview } from "@/types/lawyer";

const PAGE_SIZE = 6;

type ReviewsState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; items: LawyerPublicReview[]; page: number; totalPages: number; loadingMore: boolean };

// Takes the place of the sample page's "related news": the summary comes
// from the profile (counters + per-star breakdown), the list is paged.
export function LawyerReviewsSection({ lawyer }: { lawyer: LawyerPublicProfile }) {
  const { t } = useTranslation();
  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = `${lawyer.slug}#${reloadKey}`;
  const [result, setResult] = useState<{ key: string; state: ReviewsState } | null>(null);
  const state: ReviewsState =
    result && result.key === requestKey ? result.state : { status: "loading" };

  useEffect(() => {
    if (lawyer.reviewCount === 0) return;
    let cancelled = false;
    getLawyerReviews(lawyer.slug, { page: 1, limit: PAGE_SIZE })
      .then(({ items, meta }) => {
        if (cancelled) return;
        setResult({
          key: requestKey,
          state: { status: "ready", items, page: 1, totalPages: meta.totalPages, loadingMore: false },
        });
      })
      .catch(() => {
        if (!cancelled) setResult({ key: requestKey, state: { status: "error" } });
      });
    return () => {
      cancelled = true;
    };
    // requestKey already covers the slug and reloadKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey, lawyer.reviewCount]);

  const loadMore = async () => {
    if (state.status !== "ready" || state.loadingMore) return;
    setResult({ key: requestKey, state: { ...state, loadingMore: true } });
    try {
      const { items, meta } = await getLawyerReviews(lawyer.slug, {
        page: state.page + 1,
        limit: PAGE_SIZE,
      });
      setResult({
        key: requestKey,
        state: {
          status: "ready",
          items: [...state.items, ...items],
          page: state.page + 1,
          totalPages: meta.totalPages,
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
            <RatingSummary lawyer={lawyer} />

            <div>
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
              {state.status === "ready" && (
                <>
                  <div className="grid gap-4 md:grid-cols-2">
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

function RatingSummary({ lawyer }: { lawyer: LawyerPublicProfile }) {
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
            <li key={star} className="flex items-center gap-3 text-sm">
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
