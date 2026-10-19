import { request } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import { ADMIN, ADMIN_SESSION_FILE, apiLogin } from "./helpers";

// POST /auth/login is throttled to 5 requests a minute, so the admin logs in
// once for the whole run and every spec reuses that session.
export default async function globalSetup() {
  const context = await request.newContext();
  try {
    const session = await apiLogin(context, ADMIN.email, ADMIN.password);
    mkdirSync(dirname(ADMIN_SESSION_FILE), { recursive: true });
    writeFileSync(ADMIN_SESSION_FILE, JSON.stringify(session));
  } finally {
    await context.dispose();
  }
}
