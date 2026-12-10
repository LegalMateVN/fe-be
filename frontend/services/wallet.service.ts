import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type {
  WalletAdjustmentPayload,
  WalletOwner,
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

// Clients and lawyers whose name or email matches (at most 10): how the
// accountant reaches a wallet to adjust from the finance page.
export async function searchWalletOwners(search: string): Promise<WalletOwner[]> {
  const response = await apiClient.get<ApiEnvelope<WalletOwner[]>>(
    "/admin/wallets/owners",
    { params: search ? { search } : {} },
  );
  return response.data.data;
}
