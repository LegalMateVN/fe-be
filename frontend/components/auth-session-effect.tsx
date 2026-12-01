"use client";

import { useEffect } from "react";
import { startAuthSession } from "@/lib/auth-session";

// Settles the sign-in session of the tab once it loads: fetches the access
// token for the stored user (from the HttpOnly refresh cookie) and keeps the
// other tabs in step. See lib/auth-session.ts.
export function AuthSessionEffect() {
  useEffect(() => {
    void startAuthSession();
  }, []);
  return null;
}
