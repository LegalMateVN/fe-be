export interface AuthUser {
  id: number | string;
  name: string;
  email: string;
  role: "user" | "admin";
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
