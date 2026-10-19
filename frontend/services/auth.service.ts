import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  AuthUser,
  ForgotPasswordPayload,
  LoginPayload,
  LoginResult,
  RegisterPayload,
  ResetPasswordPayload,
} from "@/types/auth";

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

// Creates a lawyer account with an empty draft profile; the lawyer then logs
// in and completes it under /lawyer.
export async function registerLawyer(
  payload: RegisterPayload,
): Promise<AuthUser> {
  const response = await apiClient.post<ApiEnvelope<AuthUser>>(
    "/auth/register-lawyer",
    payload,
  );
  return response.data.data;
}

export async function forgotPassword(
  payload: ForgotPasswordPayload,
): Promise<string> {
  const response = await apiClient.post<ApiEnvelope<null>>(
    "/auth/forgot-password",
    payload,
  );
  return response.data.message;
}

export async function resetPassword(
  payload: ResetPasswordPayload,
): Promise<string> {
  const response = await apiClient.post<ApiEnvelope<null>>(
    "/auth/reset-password",
    payload,
  );
  return response.data.message;
}
