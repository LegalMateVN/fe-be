import { request } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import {
  ADMIN,
  ADMIN_SESSION_FILE,
  API_URL,
  apiLogin,
  STRONG_PASSWORD,
  uniqueSuffix,
  USER_SESSION_FILE,
} from "./helpers";

// POST /auth/login is throttled to 5 requests a minute, so the admin and one
// shared regular user log in once for the whole run and every spec reuses
// those sessions.
export default async function globalSetup() {
  const context = await request.newContext();
  try {
    mkdirSync(dirname(ADMIN_SESSION_FILE), { recursive: true });
    const admin = await apiLogin(context, ADMIN.email, ADMIN.password);
    writeFileSync(ADMIN_SESSION_FILE, JSON.stringify(admin));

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
      throw new Error(`Register failed for ${email}: HTTP ${registered.status()}`);
    }
    const user = await apiLogin(context, email, STRONG_PASSWORD);
    writeFileSync(USER_SESSION_FILE, JSON.stringify(user));
  } finally {
    await context.dispose();
  }
}
