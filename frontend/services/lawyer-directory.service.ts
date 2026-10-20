import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  LawyerDirectoryItem,
  LawyerDirectoryQuery,
} from "@/types/lawyer";
import type { PaginatedResponse } from "@/types/pagination";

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
