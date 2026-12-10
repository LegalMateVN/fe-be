import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type {
  CampaignVoucher,
  GrantVouchersPayload,
  GrantVouchersResult,
  MyVoucher,
  UserVoucherStatus,
} from "@/types/voucher";

// ── The client's "Ví voucher" (accountant-voucher.md § B7) ───────────────

export async function getMyVouchers(
  params: PageQueryParams & { status: UserVoucherStatus },
): Promise<PaginatedResponse<MyVoucher>> {
  const response = await apiClient.get<ApiEnvelope<MyVoucher[]>>("/vouchers", {
    params,
  });
  return { items: response.data.data, meta: response.data.meta! };
}

export async function claimVoucher(code: string): Promise<MyVoucher> {
  const response = await apiClient.post<ApiEnvelope<MyVoucher>>(
    "/vouchers/claim",
    { code },
  );
  return response.data.data;
}

// ── The admin hands a campaign's voucher out (§ B4 step 3) ───────────────

export async function grantVouchers(
  campaignId: number,
  payload: GrantVouchersPayload,
): Promise<GrantVouchersResult> {
  const response = await apiClient.post<ApiEnvelope<GrantVouchersResult>>(
    `/admin/voucher-campaigns/${campaignId}/grant`,
    payload,
  );
  return response.data.data;
}

export async function getCampaignVouchers(
  campaignId: number,
  params: PageQueryParams,
): Promise<PaginatedResponse<CampaignVoucher>> {
  const response = await apiClient.get<ApiEnvelope<CampaignVoucher[]>>(
    `/admin/voucher-campaigns/${campaignId}/vouchers`,
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}
