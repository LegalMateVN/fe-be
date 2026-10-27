import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type {
  ClientConsultation,
  ClientConsultationTab,
  ConsultationOutcomePayload,
  CreateConsultationPayload,
  LawyerConsultation,
  LawyerConsultationTab,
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

export async function getMyConsultations(
  params: PageQueryParams & { tab: ClientConsultationTab },
): Promise<PaginatedResponse<ClientConsultation>> {
  const response = await apiClient.get<ApiEnvelope<ClientConsultation[]>>(
    "/consultations",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function getMyConsultation(slug: string): Promise<ClientConsultation> {
  const response = await apiClient.get<ApiEnvelope<ClientConsultation>>(
    `/consultations/${slug}`,
  );
  return response.data.data;
}

export async function cancelMyConsultation(
  slug: string,
  reason: string,
): Promise<ClientConsultation> {
  const response = await apiClient.post<ApiEnvelope<ClientConsultation>>(
    `/consultations/${slug}/cancel`,
    { reason },
  );
  return response.data.data;
}

// ── The lawyer ──

export async function getLawyerConsultations(
  params: PageQueryParams & { tab: LawyerConsultationTab },
): Promise<PaginatedResponse<LawyerConsultation>> {
  const response = await apiClient.get<ApiEnvelope<LawyerConsultation[]>>(
    "/lawyer/consultations",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function getLawyerConsultation(slug: string): Promise<LawyerConsultation> {
  const response = await apiClient.get<ApiEnvelope<LawyerConsultation>>(
    `/lawyer/consultations/${slug}`,
  );
  return response.data.data;
}

export async function acceptConsultation(slug: string): Promise<LawyerConsultation> {
  const response = await apiClient.post<ApiEnvelope<LawyerConsultation>>(
    `/lawyer/consultations/${slug}/accept`,
  );
  return response.data.data;
}

export async function rejectConsultation(
  slug: string,
  reason: string,
): Promise<LawyerConsultation> {
  const response = await apiClient.post<ApiEnvelope<LawyerConsultation>>(
    `/lawyer/consultations/${slug}/reject`,
    { reason },
  );
  return response.data.data;
}

export async function cancelLawyerConsultation(
  slug: string,
  reason: string,
): Promise<LawyerConsultation> {
  const response = await apiClient.post<ApiEnvelope<LawyerConsultation>>(
    `/lawyer/consultations/${slug}/cancel`,
    { reason },
  );
  return response.data.data;
}

export async function submitConsultationOutcome(
  slug: string,
  payload: ConsultationOutcomePayload,
): Promise<LawyerConsultation> {
  const response = await apiClient.post<ApiEnvelope<LawyerConsultation>>(
    `/lawyer/consultations/${slug}/summary`,
    payload,
  );
  return response.data.data;
}
