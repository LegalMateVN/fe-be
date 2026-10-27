"use client";

import { EyeOff } from "lucide-react";

import { StarRating } from "@/components/lawyer-page/star-rating";
import { useTranslation } from "@/hooks/use-translation";
import { formatDateTime } from "@/lib/lawyer";
import type { ConsultationReview } from "@/types/consultation";

// A consultation's review as its two sides see it.
export function ReviewCard({ review }: { review: ConsultationReview }) {
  const { t, locale } = useTranslation();
  return (
    <div className="space-y-2" data-testid="consultation-review">
      <div className="flex flex-wrap items-center gap-2">
        <StarRating value={review.rating} className="text-lg" />
        <span className="text-sm font-medium">{review.rating}/5</span>
        <span className="text-xs text-muted-foreground">
          {formatDateTime(review.updatedAt, locale)}
        </span>
        {review.isAnonymous && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {t("review.anonymousBadge")}
          </span>
        )}
      </div>
      {review.comment && (
        <p className="text-sm whitespace-pre-line text-muted-foreground">{review.comment}</p>
      )}
      {review.isHidden && (
        <p className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
          <EyeOff className="size-3.5" />
          {t("review.hiddenNotice")}
        </p>
      )}
    </div>
  );
}
