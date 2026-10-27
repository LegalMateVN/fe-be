import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type {
  FinanceSummary,
  FinanceTransaction,
  HeldConsultation,
} from "@/types/finance";
import type { WalletTransactionType } from "@/types/wallet";

export async function getFinanceSummary(): Promise<FinanceSummary> {
  const response = await apiClient.get<ApiEnvelope<FinanceSummary>>(
    "/admin/finance/summary",
  );
  return response.data.data;
}

export async function getFinanceTransactions(
  params: PageQueryParams & {
    type?: WalletTransactionType;
    userId?: number;
  },
): Promise<PaginatedResponse<FinanceTransaction>> {
  const response = await apiClient.get<ApiEnvelope<FinanceTransaction[]>>(
    "/admin/finance/transactions",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function getHeldConsultations(
  params: PageQueryParams,
): Promise<PaginatedResponse<HeldConsultation>> {
  const response = await apiClient.get<ApiEnvelope<HeldConsultation[]>>(
    "/admin/finance/held-consultations",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}
