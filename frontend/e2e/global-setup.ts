import { type APIRequestContext, request } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import {
  ACCOUNTANT,
  ACCOUNTANT_SESSION_FILE,
  ADMIN,
  ADMIN_SESSION_FILE,
  API_URL,
  apiLogin,
  type Session,
  STRONG_PASSWORD,
  uniqueSuffix,
  USER_SESSION_FILE,
  verificationLink,
} from "./helpers";

// POST /auth/login is throttled to 5 requests a minute, so the admin, the
// accountant and one shared regular user log in once for the whole run and
// every spec reuses those sessions.
export default async function globalSetup() {
  const context = await request.newContext();
  try {
    mkdirSync(dirname(ADMIN_SESSION_FILE), { recursive: true });
    const admin = await apiLogin(context, ADMIN.email, ADMIN.password);
    writeFileSync(ADMIN_SESSION_FILE, JSON.stringify(admin));

    const accountant = await accountantLogin(context);
    writeFileSync(ACCOUNTANT_SESSION_FILE, JSON.stringify(accountant));

    const email = `e2e-shared-${uniqueSuffix()}@example.com`;
    const registered = await context.post(`${API_URL}/auth/register`, {
      data: {
        acceptTerms: true,
        name: "Người Dùng Chung",
        email,
        phone: "0912345678",
        password: STRONG_PASSWORD,
        dateOfBirth: "2000-01-01",
      },
    });
    if (!registered.ok()) {
      throw new Error(
        `Register failed for ${email}: HTTP ${registered.status()}`,
      );
    }
    const user = await apiLogin(context, email, STRONG_PASSWORD);
    writeFileSync(USER_SESSION_FILE, JSON.stringify(user));
  } finally {
    await context.dispose();
  }
}

// Signs the e2e accountant in, making it first if this stack has none yet:
// the way the real one is made (`npm run accountant:create`, run from
// ../backend like e2e/db.ts), then the password chosen from Keycloak's
// email. --replace hands over from whoever the local accountant was.
async function accountantLogin(context: APIRequestContext): Promise<Session> {
  const tried = await context.post(`${API_URL}/auth/login`, {
    data: { email: ACCOUNTANT.email, password: ACCOUNTANT.password },
  });
  if (tried.ok()) {
    const { access_token, refresh_token, user } = (await tried.json()).data;
    return { token: access_token, refreshToken: refresh_token, user };
  }
  if (tried.status() !== 401) {
    throw new Error(`Accountant login failed: HTTP ${tried.status()}`);
  }
  // npm is npm.cmd on Windows, which Node only starts through a shell.
  const windows = process.platform === "win32";
  execFileSync(
    windows ? "npm.cmd" : "npm",
    [
      "run",
      "--silent",
      "accountant:create",
      "--",
      "--email",
      ACCOUNTANT.email,
      "--name",
      // A shell splits on spaces: quote the name there.
      windows ? '"Kế Toán E2E"' : "Kế Toán E2E",
      "--replace",
    ],
    {
      cwd: join(__dirname, "..", "..", "backend"),
      stdio: "inherit",
      shell: windows,
    },
  );
  await setPasswordFromEmail(context, ACCOUNTANT.email, ACCOUNTANT.password);
  return apiLogin(context, ACCOUNTANT.email, ACCOUNTANT.password);
}

// The three steps a person takes from the set-password email: open the
// link, press "Đặt mật khẩu" on Keycloak's page, submit the form. Same
// request context throughout for Keycloak's cookies.
async function setPasswordFromEmail(
  context: APIRequestContext,
  email: string,
  password: string,
): Promise<void> {
  const unescape = (url: string) => url.replace(/&amp;/g, "&");
  const info = await context.get(await verificationLink(context, email));
  const proceed = (await info.text())
    .split('id="kc-info-message"')[1]
    ?.match(/href="([^"]+)"/)?.[1];
  if (!proceed) throw new Error(`No set-password button for ${email}`);
  const form = await context.get(unescape(proceed));
  const action = (await form.text()).match(
    /id="kc-passwd-update-form"[^>]*action="([^"]+)"/,
  )?.[1];
  if (!action) throw new Error(`No set-password form for ${email}`);
  const done = await context.post(unescape(action), {
    form: { "password-new": password, "password-confirm": password },
  });
  if (!done.ok()) {
    throw new Error(
      `Setting the password of ${email} failed: HTTP ${done.status()}`,
    );
  }
}
