import type { AuthUser } from "@/types/auth";

export type Role = AuthUser["role"];

// Each role has its own sign-in page and its own interface: users the
// public site, lawyers /lawyer (sidebar portal), admins /admin. The
// backend refuses a sign-in on another role's page (LoginPayload.portal).
const LOGIN_PATH: Record<Role, string> = {
  user: "/login",
  lawyer: "/lawyer/login",
  admin: "/admin/login",
};

const HOME_PATH: Record<Role, string> = {
  user: "/",
  lawyer: "/lawyer",
  admin: "/admin/dashboard",
};

export function loginPathFor(role: Role): string {
  return LOGIN_PATH[role];
}

export function homePathFor(role: Role): string {
  return HOME_PATH[role];
}

// The sign-in page for the area a path belongs to, e.g. where a 401 sends
// the browser. "/lawyers" (the public search) is not the lawyer portal.
export function loginPathForPath(pathname: string): string {
  if (/^\/admin(\/|$)/.test(pathname)) return LOGIN_PATH.admin;
  if (/^\/lawyer(\/|$)/.test(pathname)) return LOGIN_PATH.lawyer;
  return LOGIN_PATH.user;
}
