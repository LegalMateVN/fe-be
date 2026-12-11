import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type {
  CreatedFeePromotion,
  FeePromotion,
  FeePromotionMember,
  FeePromotionPayload,
  FeePromotionStatus,
} from "@/types/fee-promotion";

// Fee programmes for lawyers (accountant-voucher.md § B8 L2).

export async function getFeePromotions(
  params: PageQueryParams & { status?: FeePromotionStatus },
): Promise<PaginatedResponse<FeePromotion>> {
  const response = await apiClient.get<ApiEnvelope<FeePromotion[]>>(
    "/admin/fee-promotions",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function createFeePromotion(
  payload: FeePromotionPayload,
): Promise<CreatedFeePromotion> {
  const response = await apiClient.post<ApiEnvelope<CreatedFeePromotion>>(
    "/admin/fee-promotions",
    payload,
  );
  return response.data.data;
}

export async function endFeePromotion(id: number): Promise<FeePromotion> {
  const response = await apiClient.post<ApiEnvelope<FeePromotion>>(
    `/admin/fee-promotions/${id}/end`,
  );
  return response.data.data;
}

export async function getFeePromotionLawyers(
  id: number,
  params: PageQueryParams,
): Promise<PaginatedResponse<FeePromotionMember>> {
  const response = await apiClient.get<ApiEnvelope<FeePromotionMember[]>>(
    `/admin/fee-promotions/${id}/lawyers`,
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}
