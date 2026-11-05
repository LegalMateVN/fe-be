import { apiClient, type ApiEnvelope } from "./api-client";
import { useAuthStore } from "@/store/auth-store";
import type { CallCredential, CurrentCall } from "@/types/conversation";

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

// Whatever call this person has open, on whatever page they are. Null is
// the usual answer, which is why the ringer can ask for it on every sync.
export async function getCurrentCall(): Promise<CurrentCall | null> {
  const response =
    await apiClient.get<ApiEnvelope<CurrentCall | null>>(
      "/conversations/current-call",
    );
  return response.data.data;
}

// Hanging up because the call window is closing. A closing page is given
// no time to await anything, so this is a fire-and-forget fetch with
// keepalive rather than the usual client — the browser finishes sending
// it after the window is gone. The sweep would close the call a minute
// later anyway (§4); this only makes it immediate.
export function endCallOnClose(consultationSlug: string): void {
  const token = useAuthStore.getState().token;
  if (!token) return;
  const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
  void fetch(`${base}/consultations/${consultationSlug}/call/end`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    keepalive: true,
  }).catch(() => undefined);
}
