import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  ClientConsultation,
  CreateConsultationPayload,
} from "@/types/consultation";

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
