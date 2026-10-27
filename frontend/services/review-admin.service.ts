import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type {
  AdminReview,
  ReviewAnonymity,
  ReviewListQuery,
  ReviewVisibility,
} from "@/types/review";

export async function getAdminReviews(
  params: PageQueryParams &
    ReviewListQuery & {
      visibility: ReviewVisibility;
      anonymity: ReviewAnonymity;
      search?: string;
    },
): Promise<PaginatedResponse<AdminReview>> {
  const response = await apiClient.get<ApiEnvelope<AdminReview[]>>("/admin/reviews", {
    params,
  });
  return { items: response.data.data, meta: response.data.meta! };
}

// Hiding takes it off the lawyer's profile and out of their rating.
export async function setReviewHidden(id: number, isHidden: boolean): Promise<AdminReview> {
  const response = await apiClient.patch<ApiEnvelope<AdminReview>>(`/admin/reviews/${id}`, {
    isHidden,
  });
  return response.data.data;
}
