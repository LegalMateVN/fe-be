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
  role: "user" | "admin" | "lawyer";
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  dateOfBirth: string;
}

export interface LoginResult {
  access_token: string;
  user: AuthUser;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
}
