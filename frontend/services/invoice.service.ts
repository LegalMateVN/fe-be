import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type {
  AdminInvoice,
  AdminInvoiceFilters,
  AdminInvoiceSummary,
  PublicInvoice,
} from "@/types/invoice";

// Public (no sign-in): the lookup code printed on the invoice is all it
// takes, as on any e-invoice provider's lookup page.
export async function lookUpInvoice(code: string): Promise<PublicInvoice> {
  const response = await apiClient.get<ApiEnvelope<PublicInvoice>>(
    `/invoices/lookup/${encodeURIComponent(code)}`,
  );
  return response.data.data;
}

// The PDF, opened straight from the backend (a plain link, no token
// needed): shown in the browser, or saved with `download`.
export function invoicePdfUrl(code: string, download = false): string {
  const base = (apiClient.defaults.baseURL ?? "").replace(/\/$/, "");
  return `${base}/invoices/lookup/${encodeURIComponent(code)}/pdf${download ? "?download=1" : ""}`;
}

export async function getAdminInvoices(
  params: PageQueryParams & AdminInvoiceFilters,
): Promise<PaginatedResponse<AdminInvoice>> {
  const response = await apiClient.get<ApiEnvelope<AdminInvoice[]>>(
    "/admin/invoices",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function getAdminInvoiceSummary(
  params: AdminInvoiceFilters,
): Promise<AdminInvoiceSummary> {
  const response = await apiClient.get<ApiEnvelope<AdminInvoiceSummary>>(
    "/admin/invoices/summary",
    { params },
  );
  return response.data.data;
}

export async function resendInvoiceEmail(id: number): Promise<void> {
  await apiClient.post(`/admin/invoices/${id}/resend-email`);
}
