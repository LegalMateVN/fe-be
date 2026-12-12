import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type { PromotionReport } from "@/types/promotion-report";
import type {
  PromotionFunding,
  PromotionFundSummary,
  PromotionLedgerEntry,
  VoucherCampaign,
  VoucherCampaignPayload,
  VoucherCampaignStatus,
} from "@/types/promotion";

// ── The promotion fund (accountant-voucher.md § B2) ──────────────────────

export async function getPromotionFund(): Promise<PromotionFundSummary> {
  const response = await apiClient.get<ApiEnvelope<PromotionFundSummary>>(
    "/admin/promotion-fund",
  );
  return response.data.data;
}

export async function getPromotionLedger(
  params: PageQueryParams,
): Promise<PaginatedResponse<PromotionLedgerEntry>> {
  const response = await apiClient.get<ApiEnvelope<PromotionLedgerEntry[]>>(
    "/admin/promotion-fund/transactions",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function getPromotionFundings(
  params: PageQueryParams,
): Promise<PaginatedResponse<PromotionFunding>> {
  const response = await apiClient.get<ApiEnvelope<PromotionFunding[]>>(
    "/admin/promotion-fund/fundings",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

// Asked of PayOS first while it is pending, so the result page can poll it.
export async function getPayosFunding(
  orderCode: number,
): Promise<PromotionFunding> {
  const response = await apiClient.get<ApiEnvelope<PromotionFunding>>(
    `/admin/promotion-fund/fundings/payos/${orderCode}`,
  );
  return response.data.data;
}

// A PayOS QR code; the fund is credited once PayOS confirms.
export async function fundThroughPayos(
  amount: number,
  note?: string,
): Promise<PromotionFunding> {
  const response = await apiClient.post<ApiEnvelope<PromotionFunding>>(
    "/admin/promotion-fund/fundings/payos",
    { amount, note },
  );
  return response.data.data;
}

export async function cancelPayosFunding(
  orderCode: number,
): Promise<PromotionFunding> {
  const response = await apiClient.post<ApiEnvelope<PromotionFunding>>(
    `/admin/promotion-fund/fundings/payos/${orderCode}/cancel`,
  );
  return response.data.data;
}

export async function recordManualFunding(
  amount: number,
  bankReference: string,
  note?: string,
): Promise<PromotionFunding> {
  const response = await apiClient.post<ApiEnvelope<PromotionFunding>>(
    "/admin/promotion-fund/fundings/manual",
    { amount, bankReference, note },
  );
  return response.data.data;
}

export async function fundFromRevenue(
  amount: number,
  note?: string,
): Promise<PromotionFunding> {
  const response = await apiClient.post<ApiEnvelope<PromotionFunding>>(
    "/admin/promotion-fund/fundings/revenue",
    { amount, note },
  );
  return response.data.data;
}

export async function returnToRevenue(
  amount: number,
  note?: string,
): Promise<PromotionFundSummary> {
  const response = await apiClient.post<ApiEnvelope<PromotionFundSummary>>(
    "/admin/promotion-fund/return-to-revenue",
    { amount, note },
  );
  return response.data.data;
}

// ── Voucher campaigns (§ B4) ─────────────────────────────────────────────

export async function getVoucherCampaigns(
  params: PageQueryParams & { status?: VoucherCampaignStatus },
): Promise<PaginatedResponse<VoucherCampaign>> {
  const response = await apiClient.get<ApiEnvelope<VoucherCampaign[]>>(
    "/admin/voucher-campaigns",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function createVoucherCampaign(
  payload: VoucherCampaignPayload,
): Promise<VoucherCampaign> {
  const response = await apiClient.post<ApiEnvelope<VoucherCampaign>>(
    "/admin/voucher-campaigns",
    payload,
  );
  return response.data.data;
}

export async function updateVoucherCampaign(
  id: number,
  payload: VoucherCampaignPayload,
): Promise<VoucherCampaign> {
  const response = await apiClient.patch<ApiEnvelope<VoucherCampaign>>(
    `/admin/voucher-campaigns/${id}`,
    payload,
  );
  return response.data.data;
}

type CampaignAction = "submit" | "approve" | "end";

export async function actOnVoucherCampaign(
  id: number,
  action: CampaignAction,
): Promise<VoucherCampaign> {
  const response = await apiClient.post<ApiEnvelope<VoucherCampaign>>(
    `/admin/voucher-campaigns/${id}/${action}`,
  );
  return response.data.data;
}

export async function rejectVoucherCampaign(
  id: number,
  reason: string,
): Promise<VoucherCampaign> {
  const response = await apiClient.post<ApiEnvelope<VoucherCampaign>>(
    `/admin/voucher-campaigns/${id}/reject`,
    { reason },
  );
  return response.data.data;
}

// ── Reports (accountant-voucher.md V4) ───────────────────────────────────

// Voucher costs, pairs using vouchers often and the fees given up, over
// [from, to) as ISO instants.
export async function getPromotionReport(
  from: string,
  to: string,
): Promise<PromotionReport> {
  const response = await apiClient.get<ApiEnvelope<PromotionReport>>(
    "/admin/promotion-reports",
    { params: { from, to } },
  );
  return response.data.data;
}
