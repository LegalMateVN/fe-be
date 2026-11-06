// Mirrors backend/src/modules/review (review.mapper.ts, dto/review.dto.ts).

export type ReviewVisibility = "all" | "visible" | "hidden";
export type ReviewAnonymity = "all" | "anonymous" | "named";
export type ReviewSort = "newest" | "highest" | "lowest";

// What every review list can be narrowed and ordered by (QueryReviewsDto).
export interface ReviewListQuery {
  rating?: number;
  withComment?: boolean;
  sort?: ReviewSort;
}

// A review as admins moderate it: the real reviewer, whatever they chose
// to show publicly.
export interface AdminReview {
  id: number;
  rating: number;
  comment: string | null;
  isAnonymous: boolean;
  isHidden: boolean;
  createdAt: string;
  reviewer: { id: number; name: string; email: string; isDeleted: boolean };
  lawyer: { profileId: number; name: string };
  serviceName: string;
  consultationSlug: string;
}
