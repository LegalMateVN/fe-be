export type UserRole = "user" | "admin" | "lawyer";

export interface User {
  id: number | string;
  email: string;
  name?: string;
  role?: UserRole;
  phone?: string;
  dateOfBirth?: string;
  isActive?: boolean;
  avatarUrl?: string | null;
  created_At?: string;
  updated_At?: string;
}

export interface CreateUserPayload {
  email: string;
  password: string;
  name: string;
  phone: string;
  dateOfBirth: string;
}

export interface UpdateUserPayload {
  name?: string;
  phone?: string;
  dateOfBirth?: string;
  isActive?: boolean;
}

export interface UpdateProfilePayload {
  name?: string;
  phone?: string;
  dateOfBirth?: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}
