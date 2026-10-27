import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type {
  AdminReport,
  ConsultationReport,
  CreateReportPayload,
  ReportCategory,
  ReportStatusFilter,
  ResolveReportPayload,
} from "@/types/report";

// ── The client ──

// A report about the lawyer, or a dispute (category dispute_refund).
export async function createReport(
  slug: string,
  payload: CreateReportPayload,
): Promise<ConsultationReport> {
  const response = await apiClient.post<ApiEnvelope<ConsultationReport>>(
    `/consultations/${slug}/reports`,
    payload,
  );
  return response.data.data;
}

// ── Admins ──

export async function getAdminReports(
  params: PageQueryParams & {
    status: ReportStatusFilter;
    category?: ReportCategory;
    search?: string;
  },
): Promise<PaginatedResponse<AdminReport>> {
  const response = await apiClient.get<ApiEnvelope<AdminReport[]>>("/admin/reports", {
    params,
  });
  return { items: response.data.data, meta: response.data.meta! };
}

export async function getAdminReport(id: number | string): Promise<AdminReport> {
  const response = await apiClient.get<ApiEnvelope<AdminReport>>(`/admin/reports/${id}`);
  return response.data.data;
}

export async function reviewReport(id: number): Promise<AdminReport> {
  const response = await apiClient.post<ApiEnvelope<AdminReport>>(`/admin/reports/${id}/review`);
  return response.data.data;
}

export async function resolveReport(
  id: number,
  payload: ResolveReportPayload,
): Promise<AdminReport> {
  const response = await apiClient.post<ApiEnvelope<AdminReport>>(
    `/admin/reports/${id}/resolve`,
    payload,
  );
  return response.data.data;
}
