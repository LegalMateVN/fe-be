import { request } from "@playwright/test";

import { adminSession, deleteUserByEmail, userSession } from "./helpers";

// Removes the shared regular user created by global-setup.ts.
export default async function globalTeardown() {
  const context = await request.newContext();
  try {
    await deleteUserByEmail(context, adminSession(), userSession().user.email);
  } finally {
    await context.dispose();
  }
}
