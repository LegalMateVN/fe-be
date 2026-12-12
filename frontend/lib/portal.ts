import type { AuthUser } from "@/types/auth";

export type Role = AuthUser["role"];

// The roles with a sign-in page of their own; the accountant signs in on
// the admin's.
export type SignInPortal = Exclude<Role, "accountant">;

// Each role has its own sign-in page and its own interface: users the
// public site, lawyers /lawyer (sidebar portal), admins /admin. The
// backend refuses a sign-in on another role's page (LoginPayload.portal).
// The accountant works in /admin too, on the money screens only.
const LOGIN_PATH: Record<Role, string> = {
  user: "/login",
  lawyer: "/lawyer/login",
  admin: "/admin/login",
  accountant: "/admin/login",
};

const HOME_PATH: Record<Role, string> = {
  user: "/",
  lawyer: "/lawyer",
  admin: "/admin/dashboard",
  accountant: "/admin/finance",
};

// The /admin pages the accountant may open; the backend refuses the rest
// anyway, this only keeps them off pages that would show nothing but errors.
const ACCOUNTANT_PAGES = [
  "/admin/finance",
  "/admin/invoices",
  "/admin/withdrawals",
  "/admin/account",
  // Approving voucher budgets (accountant-voucher.md § A1, B4).
  "/admin/vouchers",
  // Who did what with the money (§ A3).
  "/admin/audit-logs",
  // Lower fees for lawyers lower revenue (§ B8 L2); the admin makes them.
  "/admin/fee-promotions",
];

// The platform's own people, who work in /admin.
export function isStaffRole(role: Role | undefined): boolean {
  return role === "admin" || role === "accountant";
}

export function canOpenAdminPage(role: Role, pathname: string): boolean {
  if (role === "admin") return true;
  if (role !== "accountant") return false;
  return ACCOUNTANT_PAGES.some(
    (page) => pathname === page || pathname.startsWith(`${page}/`),
  );
}

// Where a guest goes back to after signing in (?next=). Only a path on this
// site: "//host", "/\host" (browsers read "\" as "/") or "https://…" would
// turn the sign-in page into an open redirect.
export function safeNextPath(next: string | null | undefined): string {
  return next && /^\/(?![/\\])/.test(next) ? next : "/";
}

export function loginPathFor(role: Role): string {
  return LOGIN_PATH[role];
}

export function homePathFor(role: Role): string {
  return HOME_PATH[role];
}

// The public site is the client's interface: a lawyer or an admin who opens
// one of its pages (an old link, a typed address) is sent to the same page
// in their own area when it has one, else to their home there.
export function ownAreaPathFor(role: Exclude<Role, "user">, pathname: string): string {
  if (pathname === "/profile") return role === "lawyer" ? "/lawyer/account" : "/admin/account";
  if (role === "lawyer") {
    const page = /^\/(consultations|messages)(\/[^/]+)?$/.exec(pathname);
    if (page) return `/lawyer/${page[1]}${page[2] ?? ""}`;
    if (pathname === "/wallet/withdraw") return "/lawyer/withdraw";
    // The wallet and its top-up pages: a lawyer's wallet has no top-up.
    if (/^\/wallet(\/|$)/.test(pathname)) return "/lawyer/wallet";
    // The AI assistant and its conversations (the same sessions).
    if (/^\/assistant(\/|$)/.test(pathname)) return `/lawyer${pathname}`;
    // The terms and the user guide, in the lawyer portal's frame.
    if (/^\/(legal|guide)(\/|$)/.test(pathname)) return `/lawyer${pathname}`;
  }
  // The AI assistant and its conversations, as for a lawyer.
  if (role === "admin" && /^\/assistant(\/|$)/.test(pathname)) {
    return `/admin${pathname}`;
  }
  return homePathFor(role);
}

// The sign-in page for the area a path belongs to, e.g. where a 401 sends
// the browser. "/lawyers" (the public search) is not the lawyer portal.
export function loginPathForPath(pathname: string): string {
  if (/^\/admin(\/|$)/.test(pathname)) return LOGIN_PATH.admin;
  if (/^\/lawyer(\/|$)/.test(pathname)) return LOGIN_PATH.lawyer;
  return LOGIN_PATH.user;
}
