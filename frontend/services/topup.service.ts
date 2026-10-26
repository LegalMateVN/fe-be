import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type { PaymentProvider, TopupOptions, TopupOrder } from "@/types/topup";

export async function getTopupOptions(): Promise<TopupOptions> {
  const response = await apiClient.get<ApiEnvelope<TopupOptions>>(
    "/wallets/me/topups/options",
  );
  return response.data.data;
}

// Returns the order with its checkoutUrl — send the user there.
export async function createTopup(
  provider: PaymentProvider,
  amount: number,
): Promise<TopupOrder> {
  const response = await apiClient.post<ApiEnvelope<TopupOrder>>(
    "/wallets/me/topups",
    { provider, amount },
  );
  return response.data.data;
}

export async function getTopups(
  params: PageQueryParams,
): Promise<PaginatedResponse<TopupOrder>> {
  const response = await apiClient.get<ApiEnvelope<TopupOrder[]>>(
    "/wallets/me/topups",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

// Checked with the gateway first: an order already paid comes back paid.
export async function cancelTopup(orderCode: number | string): Promise<TopupOrder> {
  const response = await apiClient.post<ApiEnvelope<TopupOrder>>(
    `/wallets/me/topups/${orderCode}/cancel`,
  );
  return response.data.data;
}

// A pending order is checked with the gateway on the way, so polling this
// confirms a payment even without the gateway's webhook.
export async function getTopup(orderCode: number | string): Promise<TopupOrder> {
  const response = await apiClient.get<ApiEnvelope<TopupOrder>>(
    `/wallets/me/topups/${orderCode}`,
  );
  return response.data.data;
}
