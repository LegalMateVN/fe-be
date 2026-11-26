import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type {
  AdminConsultation,
  AdminConsultationDetail,
  AdminConsultationFilters,
  AdminConsultationMessage,
  ClientConsultation,
  ClientConsultationDetail,
  ClientConsultationTab,
  ConsultationMode,
  ConsultationOutcomePayload,
  CreateConsultationPayload,
  CreateInstantConsultationPayload,
  ConsultationReview,
  LawyerConsultation,
  LawyerConsultationDetail,
  LawyerConsultationTab,
  ReviewPayload,
} from "@/types/consultation";

// ── The client ──

// Books a scheduled consultation; the price is held from the wallet.
export async function createConsultation(
  payload: CreateConsultationPayload,
): Promise<ClientConsultation> {
  const response = await apiClient.post<ApiEnvelope<ClientConsultation>>(
    "/consultations",
    payload,
  );
  return response.data.data;
}

// Asks a lawyer who is available now; the price is held and the lawyer
// has instantResponseSeconds to accept.
export async function createInstantConsultation(
  payload: CreateInstantConsultationPayload,
): Promise<ClientConsultation> {
  const response = await apiClient.post<ApiEnvelope<ClientConsultation>>(
    "/consultations/instant",
    payload,
  );
  return response.data.data;
}

export async function getMyConsultations(
  params: PageQueryParams & { tab: ClientConsultationTab },
): Promise<PaginatedResponse<ClientConsultation>> {
  const response = await apiClient.get<ApiEnvelope<ClientConsultation[]>>(
    "/consultations",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function getMyConsultation(slug: string): Promise<ClientConsultationDetail> {
  const response = await apiClient.get<ApiEnvelope<ClientConsultationDetail>>(
    `/consultations/${slug}`,
  );
  return response.data.data;
}

export async function cancelMyConsultation(
  slug: string,
  reason: string,
): Promise<ClientConsultationDetail> {
  const response = await apiClient.post<ApiEnvelope<ClientConsultationDetail>>(
    `/consultations/${slug}/cancel`,
    { reason },
  );
  return response.data.data;
}

// The lawyer has not turned up (no message, no call) noShowCancelMinutes
// into a running consultation: cancel it with a full refund.
export async function cancelForAbsentLawyer(slug: string): Promise<ClientConsultationDetail> {
  const response = await apiClient.post<ApiEnvelope<ClientConsultationDetail>>(
    `/consultations/${slug}/cancel-absent`,
  );
  return response.data.data;
}

// ── The lawyer ──

export async function getLawyerConsultations(
  params: PageQueryParams & { tab: LawyerConsultationTab; mode?: ConsultationMode },
): Promise<PaginatedResponse<LawyerConsultation>> {
  const response = await apiClient.get<ApiEnvelope<LawyerConsultation[]>>(
    "/lawyer/consultations",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function getLawyerConsultation(slug: string): Promise<LawyerConsultationDetail> {
  const response = await apiClient.get<ApiEnvelope<LawyerConsultationDetail>>(
    `/lawyer/consultations/${slug}`,
  );
  return response.data.data;
}

export async function acceptConsultation(slug: string): Promise<LawyerConsultationDetail> {
  const response = await apiClient.post<ApiEnvelope<LawyerConsultationDetail>>(
    `/lawyer/consultations/${slug}/accept`,
  );
  return response.data.data;
}

export async function rejectConsultation(
  slug: string,
  reason: string,
): Promise<LawyerConsultationDetail> {
  const response = await apiClient.post<ApiEnvelope<LawyerConsultationDetail>>(
    `/lawyer/consultations/${slug}/reject`,
    { reason },
  );
  return response.data.data;
}

export async function cancelLawyerConsultation(
  slug: string,
  reason: string,
): Promise<LawyerConsultationDetail> {
  const response = await apiClient.post<ApiEnvelope<LawyerConsultationDetail>>(
    `/lawyer/consultations/${slug}/cancel`,
    { reason },
  );
  return response.data.data;
}

export async function submitConsultationOutcome(
  slug: string,
  payload: ConsultationOutcomePayload,
): Promise<LawyerConsultationDetail> {
  const response = await apiClient.post<ApiEnvelope<LawyerConsultationDetail>>(
    `/lawyer/consultations/${slug}/summary`,
    payload,
  );
  return response.data.data;
}

// ── Reviews (the client) ──

export async function createReview(
  slug: string,
  payload: ReviewPayload,
): Promise<ConsultationReview> {
  const response = await apiClient.post<ApiEnvelope<ConsultationReview>>(
    `/consultations/${slug}/review`,
    payload,
  );
  return response.data.data;
}

export async function updateReview(
  slug: string,
  payload: ReviewPayload,
): Promise<ConsultationReview> {
  const response = await apiClient.patch<ApiEnvelope<ConsultationReview>>(
    `/consultations/${slug}/review`,
    payload,
  );
  return response.data.data;
}

// ── Admins (read-only) ──

export async function getAdminConsultations(
  params: PageQueryParams & AdminConsultationFilters,
): Promise<PaginatedResponse<AdminConsultation>> {
  const response = await apiClient.get<ApiEnvelope<AdminConsultation[]>>(
    "/admin/consultations",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function getAdminConsultation(slug: string): Promise<AdminConsultationDetail> {
  const response = await apiClient.get<ApiEnvelope<AdminConsultationDetail>>(
    `/admin/consultations/${slug}`,
  );
  return response.data.data;
}

export async function getAdminConsultationMessages(
  slug: string,
): Promise<AdminConsultationMessage[]> {
  const response = await apiClient.get<ApiEnvelope<AdminConsultationMessage[]>>(
    `/admin/consultations/${slug}/messages`,
  );
  return response.data.data;
}

// Past its time with no outcome: cancel it and refund the client in full.
export async function cancelAdminConsultation(
  slug: string,
  reason: string,
): Promise<AdminConsultationDetail> {
  const response = await apiClient.post<ApiEnvelope<AdminConsultationDetail>>(
    `/admin/consultations/${slug}/cancel`,
    { reason },
  );
  return response.data.data;
}
