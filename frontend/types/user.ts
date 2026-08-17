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
  role?: UserRole;
}

export type UpdateUserPayload = Partial<CreateUserPayload>;
