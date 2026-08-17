import { apiClient, type ApiEnvelope } from "./api-client";
import type { LoginPayload, LoginResult } from "@/types/auth";

export async function login(payload: LoginPayload): Promise<LoginResult> {
  const response = await apiClient.post<ApiEnvelope<LoginResult>>(
    "/auth/login",
    payload,
  );
  return response.data.data;
}
