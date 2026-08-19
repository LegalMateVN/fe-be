export type UserRole = "user" | "admin";

export interface User {
  id: number | string;
  email: string;
  name?: string;
  role?: UserRole;
  phone?: string;
  dateOfBirth?: string;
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
