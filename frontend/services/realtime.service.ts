import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  HintVerificationKey,
  RealtimeSession,
  SignalingToken,
  SyncedMessage,
} from "@/types/conversation";

// Registers this tab, and keeps it registered (the same call is the
// heartbeat). For a lawyer it is also what keeps them "online".
export async function registerDevice(
  deviceId: string,
): Promise<RealtimeSession> {
  const response = await apiClient.post<ApiEnvelope<RealtimeSession>>(
    "/realtime/devices",
    { deviceId },
  );
  return response.data.data;
}

export async function forgetDevice(deviceId: string): Promise<void> {
  await apiClient.delete(`/realtime/devices/${deviceId}`);
}

export async function getSignalingToken(
  deviceId: string,
): Promise<SignalingToken> {
  const response = await apiClient.post<ApiEnvelope<SignalingToken>>(
    "/realtime/signaling-token",
    { deviceId },
  );
  return response.data.data;
}

export async function getHintVerificationKey(): Promise<HintVerificationKey> {
  const response = await apiClient.get<ApiEnvelope<HintVerificationKey>>(
    "/realtime/hint-verification-key",
  );
  return response.data.data;
}

// Where a verified hint sends us, and the whole of chat when Agora is
// off. Called without a cursor after login, after reconnecting, after a
// hint and on a timer.
export async function chatSync(
  params: { cursor?: string; limit?: number } = {},
): Promise<{ messages: SyncedMessage[]; nextCursor: string | null }> {
  const response = await apiClient.get<
    ApiEnvelope<{ messages: SyncedMessage[]; nextCursor: string | null }>
  >("/realtime/chat-sync", { params });
  return response.data.data;
}
