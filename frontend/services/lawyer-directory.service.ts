import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  LawyerAvailability,
  LawyerDirectoryItem,
  LawyerDirectoryQuery,
  LawyerPublicProfile,
  LawyerProvince,
  LawyerPublicReview,
} from "@/types/lawyer";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type { ReviewListQuery } from "@/types/review";

// Public — works without a login (backend: LawyerController).
export async function getLawyerDirectory(
  params: LawyerDirectoryQuery,
): Promise<PaginatedResponse<LawyerDirectoryItem>> {
  const response = await apiClient.get<ApiEnvelope<LawyerDirectoryItem[]>>(
    "/lawyers",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function getLawyerProvinces(): Promise<LawyerProvince[]> {
  const response =
    await apiClient.get<ApiEnvelope<LawyerProvince[]>>("/lawyers/provinces");
  return response.data.data;
}

export async function getLawyerProfile(
  slug: string,
): Promise<LawyerPublicProfile> {
  const response = await apiClient.get<ApiEnvelope<LawyerPublicProfile>>(
    `/lawyers/${encodeURIComponent(slug)}`,
  );
  return response.data.data;
}

export async function getLawyerReviews(
  slug: string,
  params: PageQueryParams & ReviewListQuery,
): Promise<PaginatedResponse<LawyerPublicReview>> {
  const response = await apiClient.get<ApiEnvelope<LawyerPublicReview[]>>(
    `/lawyers/${encodeURIComponent(slug)}/reviews`,
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function getLawyerAvailability(
  slug: string,
): Promise<LawyerAvailability> {
  const response = await apiClient.get<ApiEnvelope<LawyerAvailability>>(
    `/lawyers/${encodeURIComponent(slug)}/availability`,
  );
  return response.data.data;
}
