import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type {
  WalletAdjustmentPayload,
  WalletSummary,
  WalletTransaction,
} from "@/types/wallet";

export async function getMyWallet(): Promise<WalletSummary> {
  const response =
    await apiClient.get<ApiEnvelope<WalletSummary>>("/wallets/me");
  return response.data.data;
}

export async function getMyTransactions(
  params: PageQueryParams,
): Promise<PaginatedResponse<WalletTransaction>> {
  const response = await apiClient.get<ApiEnvelope<WalletTransaction[]>>(
    "/wallets/me/transactions",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

// ── Admin ──

export async function getUserWallet(
  userId: number | string,
): Promise<WalletSummary> {
  const response = await apiClient.get<ApiEnvelope<WalletSummary>>(
    `/admin/wallets/users/${userId}`,
  );
  return response.data.data;
}

export async function adjustUserWallet(
  userId: number | string,
  payload: WalletAdjustmentPayload,
): Promise<WalletSummary> {
  const response = await apiClient.post<ApiEnvelope<WalletSummary>>(
    `/admin/wallets/users/${userId}/adjustments`,
    payload,
  );
  return response.data.data;
}
