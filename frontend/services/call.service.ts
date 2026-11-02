import { apiClient, type ApiEnvelope } from "./api-client";
import type { CallCredential } from "@/types/conversation";

// The voice call of one consultation (phase2-data-model.md §4, "Gọi điện
// trong phiên"). Starting a call, picking one up and rejoining after a
// reload are all the same request: what it does depends on the call the
// consultation already has, which the backend decides.
export async function joinCall(
  consultationSlug: string,
): Promise<CallCredential> {
  const response = await apiClient.post<ApiEnvelope<CallCredential>>(
    `/consultations/${consultationSlug}/call`,
  );
  return response.data.data;
}

// Hanging up, refusing and giving up are one route: the backend works out
// which it was from who sent it and whether the call had been answered.
export async function endCall(consultationSlug: string): Promise<void> {
  await apiClient.post(`/consultations/${consultationSlug}/call/end`);
}
