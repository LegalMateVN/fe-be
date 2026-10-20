import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  LawyerAdminDetail,
  LawyerAdminListItem,
  VerificationStatus,
} from "@/types/lawyer";
import type { PaginatedResponse } from "@/types/pagination";

export interface GetLawyersParams {
  page: number;
  limit: number;
  verificationStatus?: VerificationStatus;
  pendingCredentialUpdate?: boolean;
  search?: string;
}

export async function getLawyers(
  params: GetLawyersParams,
): Promise<PaginatedResponse<LawyerAdminListItem>> {
  const response = await apiClient.get<ApiEnvelope<LawyerAdminListItem[]>>(
    "/admin/lawyers",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function getPendingCount(): Promise<number> {
  const response = await apiClient.get<ApiEnvelope<{ count: number }>>(
    "/admin/lawyers/pending-count",
  );
  return response.data.data.count;
}

export async function getLawyer(id: number): Promise<LawyerAdminDetail> {
  const response = await apiClient.get<ApiEnvelope<LawyerAdminDetail>>(
    `/admin/lawyers/${id}`,
  );
  return response.data.data;
}

// A 5-minute signed URL — fetch it right before opening the file.
export async function getDocumentViewUrl(
  lawyerId: number,
  documentId: number,
): Promise<string> {
  const response = await apiClient.get<ApiEnvelope<{ url: string }>>(
    `/admin/lawyers/${lawyerId}/documents/${documentId}/view-url`,
  );
  return response.data.data.url;
}

export async function approveLawyer(id: number): Promise<LawyerAdminDetail> {
  const response = await apiClient.post<ApiEnvelope<LawyerAdminDetail>>(
    `/admin/lawyers/${id}/approve`,
  );
  return response.data.data;
}

export async function rejectLawyer(
  id: number,
  reason: string,
): Promise<LawyerAdminDetail> {
  const response = await apiClient.post<ApiEnvelope<LawyerAdminDetail>>(
    `/admin/lawyers/${id}/reject`,
    { reason },
  );
  return response.data.data;
}

export async function approveCredentialUpdate(
  id: number,
): Promise<LawyerAdminDetail> {
  const response = await apiClient.post<ApiEnvelope<LawyerAdminDetail>>(
    `/admin/lawyers/${id}/credential-update/approve`,
  );
  return response.data.data;
}

export async function rejectCredentialUpdate(
  id: number,
  reason: string,
): Promise<LawyerAdminDetail> {
  const response = await apiClient.post<ApiEnvelope<LawyerAdminDetail>>(
    `/admin/lawyers/${id}/credential-update/reject`,
    { reason },
  );
  return response.data.data;
}
