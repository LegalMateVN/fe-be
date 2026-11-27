import type { GoogleSignInConfig } from "@/types/auth";

// Sign in with Google from the web (keycloak-auth.md, "Đăng nhập bằng
// Google"): the browser goes to Keycloak, which sends it straight on to
// Google, and comes back to /auth/google/callback with a code. The code is
// only worth something with the PKCE verifier kept here, and the state
// check stops a code from someone else's sign-in being slipped in.
//
// Kept in localStorage, not sessionStorage: when Keycloak has to confirm the
// email first, the sign-in ends in the tab the link in that email opens.

const STORAGE_KEY = "legalmate-google-sign-in";
// Long enough for the "link to your existing account?" pages and an email.
const MAX_AGE_MS = 30 * 60 * 1000;

type Pending = {
  state: string;
  verifier: string;
  next: string;
  startedAt: number;
};

export function googleRedirectUri(): string {
  return `${window.location.origin}/auth/google/callback`;
}

// `locale`: the site's language, so Keycloak's own pages on the way (link
// to an existing account, its password) speak it too instead of following
// the browser's.
export async function startGoogleSignIn(
  config: GoogleSignInConfig,
  next: string,
  locale: string,
): Promise<void> {
  const verifier = randomToken(32);
  const state = randomToken(16);
  const pending: Pending = { state, verifier, next, startedAt: Date.now() };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(pending));

  const url = new URL(config.authorizationEndpoint);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    response_type: "code",
    scope: "openid",
    redirect_uri: googleRedirectUri(),
    state,
    code_challenge: await sha256Base64Url(verifier),
    code_challenge_method: "S256",
    ui_locales: locale,
  }).toString();
  window.location.assign(url.toString());
}

// The verifier and destination of the sign-in this state belongs to. Used
// once: a reload of the callback page, or a state from elsewhere, gets null.
export function takeGoogleSignIn(
  state: string | null,
): { verifier: string; next: string } | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw || !state) return null;
  let pending: Pending;
  try {
    pending = JSON.parse(raw) as Pending;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return null;
  }
  if (pending.state !== state) return null;
  localStorage.removeItem(STORAGE_KEY);
  if (Date.now() - pending.startedAt > MAX_AGE_MS) return null;
  return { verifier: pending.verifier, next: pending.next };
}

function randomToken(bytes: number): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

async function sha256Base64Url(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return base64Url(new Uint8Array(digest));
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
