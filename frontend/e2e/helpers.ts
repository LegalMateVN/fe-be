import type { APIRequestContext, APIResponse, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const API_URL = process.env.E2E_API_URL ?? "http://localhost:3000";

// The local inbox Keycloak sends to (docker compose service "mailpit").
export const MAILPIT_URL =
  process.env.E2E_MAILPIT_URL ?? "http://localhost:8025";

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
  let response = await request.post(`${API_URL}/auth/login`, {
    data: { email, password },
  });
  // POST /auth/login allows 5 requests a minute for the whole suite: wait
  // the window out once rather than fail. A caller that can get here gives
  // its hook or test the extra time (test.setTimeout).
  if (response.status() === 429) {
    const seconds = Number(response.headers()["retry-after"]) || 60;
    await new Promise((resolve) => setTimeout(resolve, (seconds + 1) * 1000));
    response = await request.post(`${API_URL}/auth/login`, {
      data: { email, password },
    });
  }
  // A new account can't sign in before its email is confirmed
  // (keycloak-auth.md). Specs that register through the API only need a
  // working account, so it is confirmed here the way a person would: the
  // link from the mail. The flow itself is tested in email-verification.
  if (response.status() === 403) {
    const body = await response.json();
    if (body.data?.reason === "emailNotVerified") {
      await confirmEmail(request, email);
      response = await request.post(`${API_URL}/auth/login`, {
        data: { email, password },
      });
    }
  }
  if (!response.ok()) {
    throw new Error(`Login failed for ${email}: HTTP ${response.status()}`);
  }
  const { access_token, user } = (await response.json()).data;
  return { token: access_token, user };
}

// The newest confirmation link Keycloak mailed to this address. Waits a
// little: the mail leaves after the sign-up request has already answered.
export async function verificationLink(
  request: APIRequestContext,
  email: string,
): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const search = await request.get(`${MAILPIT_URL}/api/v1/search`, {
      params: { query: `to:"${email}"` },
    });
    const [newest] = (await search.json()).messages ?? [];
    if (newest) {
      const message = await request.get(
        `${MAILPIT_URL}/api/v1/message/${newest.ID}`,
      );
      const html: string = (await message.json()).HTML;
      const link = html.match(/href="([^"]*action-token[^"]*)"/)?.[1];
      if (link) return link.replace(/&amp;/g, "&");
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`No confirmation email for ${email}`);
}

// The 6-digit code of the newest withdrawal-code mail to this address
// (WithdrawalCodeService mails it through the backend's SMTP, Mailpit
// locally). Waits a little, like verificationLink.
export async function withdrawalCode(
  request: APIRequestContext,
  email: string,
): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const search = await request.get(`${MAILPIT_URL}/api/v1/search`, {
      params: { query: `to:"${email}" subject:"rút tiền"` },
    });
    const [newest] = (await search.json()).messages ?? [];
    const code = (newest?.Subject as string | undefined)?.match(/\d{6}$/)?.[0];
    if (code) return code;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`No withdrawal code mailed to ${email}`);
}

// Opens the link, then presses the confirm button on Keycloak's page — the
// two steps a person takes. Same request context throughout: the second
// step needs the cookie the first one set.
export async function confirmEmail(
  request: APIRequestContext,
  email: string,
): Promise<void> {
  const page = await request.get(await verificationLink(request, email));
  const info = (await page.text()).split('id="kc-info-message"')[1] ?? "";
  const confirm = info.match(/href="([^"]+)"/)?.[1];
  if (!confirm) throw new Error(`No confirm button for ${email}`);
  const done = await request.get(confirm.replace(/&amp;/g, "&"));
  if (!done.ok()) {
    throw new Error(`Confirming ${email} failed: HTTP ${done.status()}`);
  }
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
// list until the purge job removes it after the grace period. An account a
// plain delete refuses (an earning still pending, a consultation left
// open) is deleted the way an admin would: forced, which cancels and
// refunds its consultations and writes the rest of its money out
// (phase2-data-model.md §7). Without that the account silently stays.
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
  const users: { id: number; email: string }[] =
    (await response.json()).data ?? [];
  for (const user of users.filter((u) => u.email === email)) {
    await drainWallet(request, admin, user.id);
    const deleted = await request.delete(`${API_URL}/users/${user.id}`, {
      headers,
    });
    if (!deleted.ok()) {
      await request.post(`${API_URL}/users/${user.id}/force-delete`, {
        headers,
        data: { note: "Dọn dữ liệu sau khi chạy test" },
      });
    }
  }
}

// An account holding money can't be deleted (phase2-data-model.md §7), and
// the money specs leave some behind, so take it back the way an admin
// would before deleting the account.
async function drainWallet(
  request: APIRequestContext,
  admin: Session,
  userId: number,
): Promise<void> {
  const headers = { Authorization: `Bearer ${admin.token}` };
  const response = await request.get(
    `${API_URL}/admin/wallets/users/${userId}`,
    { headers },
  );
  if (!response.ok()) return;
  const { balance } = (await response.json()).data as { balance: number };
  if (balance <= 0) return;
  await request.post(`${API_URL}/admin/wallets/users/${userId}/adjustments`, {
    headers,
    data: { amount: -balance, note: "Thu hồi số dư sau khi chạy test" },
  });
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

export interface ApprovedLawyer {
  session: Session;
  profileId: number;
  slug: string;
}

// A lawyer account taken through the whole verification flow over the API
// (register → profile → documents → submit → admin approves), for specs
// about what an approved lawyer does next. Uses one of the run's logins.
export async function createApprovedLawyer(
  request: APIRequestContext,
  admin: Session,
  lawyer: {
    name: string;
    email: string;
    province: string;
    practiceAreaSlugs: string[];
  },
): Promise<ApprovedLawyer> {
  const register = await request.post(`${API_URL}/auth/register-lawyer`, {
    data: {
      name: lawyer.name,
      email: lawyer.email,
      phone: "0912345678",
      password: STRONG_PASSWORD,
      dateOfBirth: "1988-04-12",
    },
  });
  if (!register.ok())
    throw new Error(`register-lawyer: HTTP ${register.status()}`);

  const session = await apiLogin(request, lawyer.email, STRONG_PASSWORD);
  const headers = { Authorization: `Bearer ${session.token}` };
  const areas: { id: number; slug: string }[] = (
    await (await request.get(`${API_URL}/practice-areas`)).json()
  ).data;

  const ok = async <T = unknown>(
    label: string,
    response: APIResponse,
  ): Promise<T> => {
    if (!response.ok())
      throw new Error(
        `${label}: HTTP ${response.status()} ${await response.text()}`,
      );
    return ((await response.json()) as { data: T }).data;
  };
  await ok(
    "update profile",
    await request.patch(`${API_URL}/lawyers/me`, {
      headers,
      data: {
        bio: "Luật sư kiểm thử tự động.",
        yearsOfExperience: 7,
        licenseNumber: `E2E-${uniqueSuffix()}`,
        barAssociation: "Đoàn Luật sư TP. Hồ Chí Minh",
        province: lawyer.province,
        practiceAreaIds: areas
          .filter((area) => lawyer.practiceAreaSlugs.includes(area.slug))
          .map((area) => area.id),
      },
    }),
  );
  for (const [type, file] of [
    ["license", SAMPLE_PDF],
    ["bar_card", SAMPLE_PNG],
  ] as const) {
    await ok(
      `upload ${type}`,
      await request.post(`${API_URL}/lawyers/me/documents`, {
        headers,
        multipart: { type, file },
      }),
    );
  }
  const profile = await ok<{ id: number; slug: string }>(
    "submit",
    await request.post(`${API_URL}/lawyers/me/submit`, { headers }),
  );
  await ok(
    "approve",
    await request.post(`${API_URL}/admin/lawyers/${profile.id}/approve`, {
      headers: { Authorization: `Bearer ${admin.token}` },
    }),
  );
  return { session, profileId: profile.id, slug: profile.slug };
}
