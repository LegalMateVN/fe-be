import type { APIRequestContext, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const API_URL = process.env.E2E_API_URL ?? "http://localhost:3000";

// Seeded by the SeedDefaultAdminUser migration (see the repo README).
export const ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL ?? "admin@gmail.com",
  password: process.env.E2E_ADMIN_PASSWORD ?? "admin",
};

// Written once per run by global-setup.ts.
export const ADMIN_SESSION_FILE = join(__dirname, ".auth", "admin.json");

export function adminSession(): Session {
  return JSON.parse(readFileSync(ADMIN_SESSION_FILE, "utf8")) as Session;
}

// A regular user registered and logged in once per run by global-setup.ts
// and deleted by global-teardown.ts — for specs that only need "some
// signed-in user" without spending a throttled login.
export const USER_SESSION_FILE = join(__dirname, ".auth", "user.json");

export function userSession(): Session {
  return JSON.parse(readFileSync(USER_SESSION_FILE, "utf8")) as Session;
}

export const STRONG_PASSWORD = "StrongPassword123@";

export interface Session {
  token: string;
  user: { id: number; role: string; name: string; email: string };
}

export function uniqueSuffix(): string {
  return `${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

export async function apiLogin(
  request: APIRequestContext,
  email: string,
  password: string,
): Promise<Session> {
  const response = await request.post(`${API_URL}/auth/login`, {
    data: { email, password },
  });
  if (!response.ok()) {
    throw new Error(`Login failed for ${email}: HTTP ${response.status()}`);
  }
  const { access_token, user } = (await response.json()).data;
  return { token: access_token, user };
}

// Starts the page already logged in, the way the app persists the session
// (zustand persist in store/auth-store.ts), so a spec doesn't have to go
// through the login form when that isn't what it tests.
export async function useSession(page: Page, session: Session): Promise<void> {
  await page.addInitScript(
    ({ token, user }) => {
      window.localStorage.setItem(
        "auth-storage",
        JSON.stringify({ state: { token, user }, version: 0 }),
      );
    },
    { token: session.token, user: session.user },
  );
}

// A soft delete like any other — the account stays in the admin's Deleted
// list until the purge job removes it after the grace period.
export async function deleteUserByEmail(
  request: APIRequestContext,
  admin: Session,
  email: string,
): Promise<void> {
  const headers = { Authorization: `Bearer ${admin.token}` };
  const response = await request.get(`${API_URL}/users`, {
    headers,
    params: { search: email, limit: 10 },
  });
  const users: { id: number; email: string }[] = (await response.json()).data ?? [];
  for (const user of users.filter((u) => u.email === email)) {
    await request.delete(`${API_URL}/users/${user.id}`, { headers });
  }
}

// Minimal valid files for the document upload inputs.
export const SAMPLE_PDF = {
  name: "chung-chi-hanh-nghe.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"),
};

export const SAMPLE_PNG = {
  name: "the-luat-su.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  ),
};
