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

export interface LoginResult {
  access_token: string;
  user: AuthUser;
}
