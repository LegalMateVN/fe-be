import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageMeta, PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type { FeedbackRating } from "@/types/chat";
import type { AdminChatFeedback, AdminChatFeedbackCounts } from "@/types/chat-feedback";

export async function getAdminChatFeedback(
  params: PageQueryParams & { rating?: FeedbackRating },
): Promise<PaginatedResponse<AdminChatFeedback> & { counts: AdminChatFeedbackCounts }> {
  const response = await apiClient.get<
    ApiEnvelope<{ items: AdminChatFeedback[]; meta: PageMeta; counts: AdminChatFeedbackCounts }>
  >("/admin/chat-feedback", { params });
  return response.data.data;
}
