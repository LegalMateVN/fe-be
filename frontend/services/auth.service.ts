import { apiClient, type ApiEnvelope } from "./api-client";
import type { AuthUser, LoginPayload, LoginResult, RegisterPayload } from "@/types/auth";

export async function login(payload: LoginPayload): Promise<LoginResult> {
  const response = await apiClient.post<ApiEnvelope<LoginResult>>(
    "/auth/login",
    payload,
  );
  return response.data.data;
}

export async function register(payload: RegisterPayload): Promise<AuthUser> {
  const response = await apiClient.post<ApiEnvelope<AuthUser>>(
    "/auth/register",
    payload,
  );
  return response.data.data;
}
