"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useState } from "react";

import { StarInput } from "@/components/consultation/star-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import type { ConsultationReview, ReviewPayload } from "@/types/consultation";

// Same limit as the backend's review DTO.
const MAX_COMMENT_LENGTH = 1000;

// Writing a review, or editing it (`initial`).
export function ReviewForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial?: ConsultationReview;
  onSubmit: (payload: ReviewPayload) => Promise<void>;
  onCancel?: () => void;
}) {
  const { t } = useTranslation();
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [comment, setComment] = useState(initial?.comment ?? "");
  const [isAnonymous, setIsAnonymous] = useState(initial?.isAnonymous ?? false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (rating === 0) {
      setError(t("review.ratingRequired"));
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await onSubmit({ rating, comment: comment.trim(), isAnonymous });
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("consultation.actionError"));
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <StarInput value={rating} onChange={setRating} />
      <div className="space-y-1.5">
        <Label htmlFor="review-comment">{t("review.commentLabel")}</Label>
        <Textarea
          id="review-comment"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder={t("review.commentPlaceholder")}
          maxLength={MAX_COMMENT_LENGTH}
          className="min-h-24 text-sm"
        />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={isAnonymous}
          onChange={(event) => setIsAnonymous(event.target.checked)}
          className="mt-0.5 size-4 accent-primary"
        />
        <span>
          {t("review.anonymousLabel")}
          <span className="block text-xs text-muted-foreground">{t("review.anonymousHint")}</span>
        </span>
      </label>
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="outline" disabled={isSaving} onClick={onCancel}>
            {t("consultation.back")}
          </Button>
        )}
        <Button type="submit" disabled={isSaving}>
          {isSaving && <Loader2 className="animate-spin" />}
          {t(initial ? "review.save" : "review.submit")}
        </Button>
      </div>
    </form>
  );
}
