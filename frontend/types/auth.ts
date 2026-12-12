export interface AuthUser {
  id: number | string;
  name: string;
  email: string;
  phone?: string;
  dateOfBirth?: string;
  isActive?: boolean;
  avatarUrl?: string | null;
  created_At?: string;
  updated_At?: string;
  role: "user" | "admin" | "lawyer" | "accountant";
}

export interface LoginPayload {
  email: string;
  password: string;
  // The sign-in page in use; the backend refuses another role's account
  // with 403 and data.accountRole (see lib/portal.ts).
  portal?: AuthUser["role"];
}

export interface RegisterPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  dateOfBirth: string;
  // The sign-up checkbox: the legal documents (lib/legal.ts). The backend
  // refuses a sign-up without it.
  acceptTerms: boolean;
}

// The refresh token is not here: the browser gets it as an HttpOnly cookie.
export interface LoginResult {
  access_token: string;
  // Seconds.
  expires_in: number;
  refresh_expires_in: number;
  user: AuthUser;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
}

// Sign in with Google (keycloak-auth.md, "Đăng nhập bằng Google"): where to
// send the browser, from GET /auth/google. enabled is false until Google is
// set up on the Keycloak side; the buttons are hidden then.
export interface GoogleSignInConfig {
  enabled: boolean;
  authorizationEndpoint: string;
  clientId: string;
}
