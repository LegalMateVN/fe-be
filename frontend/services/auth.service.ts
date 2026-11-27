import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  AuthUser,
  ForgotPasswordPayload,
  GoogleSignInConfig,
  LoginPayload,
  LoginResult,
  RegisterPayload,
  ResetPasswordPayload,
} from "@/types/auth";

// The backend answers the browser with the refresh token as an HttpOnly
// cookie (withCredentials lets it be stored), and only the access token in
// the body. Hand the result to startSession (lib/auth-session.ts).
export async function login(payload: LoginPayload): Promise<LoginResult> {
  const response = await apiClient.post<ApiEnvelope<LoginResult>>(
    "/auth/login",
    payload,
    { withCredentials: true },
  );
  return response.data.data;
}

export async function getGoogleSignInConfig(): Promise<GoogleSignInConfig> {
  const response =
    await apiClient.get<ApiEnvelope<GoogleSignInConfig>>("/auth/google");
  return response.data.data;
}

// The end of the trip to Google: signs in like login() does. A first
// sign-in makes the client account on the way.
export async function googleSignIn(payload: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}): Promise<LoginResult> {
  const response = await apiClient.post<ApiEnvelope<LoginResult>>(
    "/auth/google",
    payload,
    { withCredentials: true },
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

// Always answers with the same message, whether or not the email is waiting
// to be confirmed (the backend doesn't reveal which emails have accounts).
export async function resendVerification(email: string): Promise<string> {
  const response = await apiClient.post<ApiEnvelope<null>>(
    "/auth/resend-verification",
    { email },
  );
  return response.data.message;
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
