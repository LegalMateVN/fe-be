import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type { SettlementStatus } from "@/types/consultation";
import type { EarningsRow, EarningsSummary } from "@/types/earnings";

export async function getMyEarningsSummary(): Promise<EarningsSummary> {
  const response = await apiClient.get<ApiEnvelope<EarningsSummary>>(
    "/lawyer/earnings/summary",
  );
  return response.data.data;
}

export async function getMyEarnings(
  params: PageQueryParams & { settlementStatus?: SettlementStatus },
): Promise<PaginatedResponse<EarningsRow>> {
  const response = await apiClient.get<ApiEnvelope<EarningsRow[]>>(
    "/lawyer/earnings",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}
