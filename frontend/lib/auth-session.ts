import axios from "axios";
import { isTokenExpired } from "@/lib/jwt";
import { loginPathForPath } from "@/lib/portal";
import { useAuthStore } from "@/store/auth-store";
import { useLocaleStore } from "@/store/locale-store";
import {
  type SignedOutReason,
  useSignedOutStore,
} from "@/store/signed-out-store";
import type { AuthUser } from "@/types/auth";

// The web side of a sign-in session (keycloak-auth.md, "Phiên đăng nhập").
//
// - The refresh token is an HttpOnly cookie the backend sets on
//   /auth/login and /auth/refresh: no script here ever sees it.
// - The access token (15 minutes) lives in memory, per tab. A new tab, a
//   reload, or a token about to run out gets a fresh one from
//   POST /auth/refresh, which sends the cookie.
// - Tabs keep each other in step over a BroadcastChannel: a token one tab
//   fetched is handed to the others, and signing in or out in one tab does
//   the same in all. A Web Lock makes the tabs take turns refreshing, so a
//   tab that waited picks up the token another just shared instead of
//   asking again. (Refresh tokens don't rotate, so even two refreshes at
//   once would both succeed — the lock only saves the extra request.)
// - One web session per account (keycloak-auth.md, "Một phiên cho mỗi loại
//   thiết bị"): signing in on another browser ends this one. Every tab then
//   shows a dialog saying why (components/auth/signed-out-dialog.tsx), whose
//   button leads to the sign-in page. A tab coming back into view checks at
//   once, so the person sees it then rather than at their next click.

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
const CHANNEL = "legalmate-auth";
const REFRESH_LOCK = "legalmate-auth-refresh";
// Refresh this long before the access token expires.
const EXPIRY_MARGIN_MS = 30_000;
// A tab coming back into view asks whether its session still stands at most
// this often.
const RETURN_CHECK_MS = 10_000;

type SessionMessage =
  | { type: "session"; token: string; user: AuthUser }
  | { type: "signed-out"; reason?: SignedOutReason };

// Only for the session endpoints: no Bearer header, no 401 handling of its
// own (api-client.ts calls into this file on a 401), and the cookie sent.
const authHttp = axios.create({ baseURL: API_URL, withCredentials: true });
authHttp.interceptors.request.use((config) => {
  config.headers["Accept-Language"] = useLocaleStore.getState().locale;
  return config;
});

let channel: BroadcastChannel | null = null;
let inFlight: Promise<string | null> | null = null;
let lastReturnCheck = 0;
let leaving = false;

function broadcast(message: SessionMessage): void {
  channel?.postMessage(message);
}

// Called once, from AuthSessionEffect in the root layout: listens to the
// other tabs, then settles this tab's session (hasHydrated).
export async function startAuthSession(): Promise<void> {
  if (typeof BroadcastChannel !== "undefined" && !channel) {
    channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = (event: MessageEvent<SessionMessage>) => {
      const message = event.data;
      if (message.type === "session") {
        useAuthStore.getState().setSession(message.token, message.user);
      } else {
        useAuthStore.getState().clearSession();
        if (message.reason) useSignedOutStore.getState().show(message.reason);
      }
    };
    document.addEventListener("visibilitychange", checkOnReturn);
  }

  // Only someone who signed in on this browser has a cookie to send;
  // anonymous visitors cost no request.
  if (useAuthStore.getState().user) {
    await refreshSession().catch(() => null);
  }
  useAuthStore.getState().setHasHydrated(true);
}

// After a successful sign-in (the backend already set the cookie).
export function startSession(token: string, user: AuthUser): void {
  useAuthStore.getState().setSession(token, user);
  broadcast({ type: "session", token, user });
}

// A usable access token, refreshed first if it is missing or about to
// expire; null when nobody is signed in or the session has ended.
export async function getAccessToken(): Promise<string | null> {
  const { token, user } = useAuthStore.getState();
  if (token && !isTokenExpired(token, EXPIRY_MARGIN_MS)) return token;
  if (!token && !user) return null;
  // Keycloak unreachable: send what there is and let the request fail.
  return refreshSession().catch(() => token);
}

// A new access token from the cookie. One request per tab at a time;
// resolves to null once the session is over (signed out, expired, the
// account locked or deleted), after clearing it everywhere. Rejects only
// when the backend can't be reached, which leaves the session as it was.
export function refreshSession(): Promise<string | null> {
  inFlight ??= refreshInTurn().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function refreshInTurn(): Promise<string | null> {
  const before = useAuthStore.getState().token;
  return withRefreshLock(async () => {
    // Another tab refreshed while this one waited, and shared its token.
    const current = useAuthStore.getState().token;
    if (current && current !== before && !isTokenExpired(current, EXPIRY_MARGIN_MS)) {
      return current;
    }
    try {
      const response = await authHttp.post<{
        data: { access_token: string; user: AuthUser };
      }>("/auth/refresh");
      const { access_token, user } = response.data.data;
      startSession(access_token, user);
      return access_token;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        const reason = error.response.data?.data?.reason;
        endSessionHere(reason === "signedInElsewhere" ? "elsewhere" : undefined);
        return null;
      }
      throw error;
    }
  });
}

// Signs this device out: the backend ends the Keycloak session and clears
// the cookie, then every tab drops the session. Other devices (the phone
// app, another browser) keep theirs. The access token already handed out
// would still pass for up to 15 minutes, which is why it is dropped from
// memory here at once.
export async function signOut(): Promise<void> {
  try {
    await authHttp.post("/auth/logout");
  } catch {
    // Signed out here regardless; the session runs out on its own.
  }
  endSessionHere();
}

function endSessionHere(reason?: SignedOutReason): void {
  useAuthStore.getState().clearSession();
  broadcast({ type: "signed-out", reason });
  if (reason) useSignedOutStore.getState().show(reason);
}

// The sign-in page of the area this tab is in, once (api-client.ts after a
// 401 that ended the session). Not while the dialog saying why is open: its
// button goes there.
export function goToSignIn(): void {
  if (leaving || typeof window === "undefined") return;
  if (useSignedOutStore.getState().reason) return;
  const loginPath = loginPathForPath(window.location.pathname);
  if (window.location.pathname === loginPath) return;
  leaving = true;
  window.location.href = loginPath;
}

function checkOnReturn(): void {
  if (document.visibilityState !== "visible") return;
  if (!useAuthStore.getState().user) return;
  if (Date.now() - lastReturnCheck < RETURN_CHECK_MS) return;
  lastReturnCheck = Date.now();
  refreshSession().catch(() => null);
}

function withRefreshLock<T>(work: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks) {
    // Resolves to whatever `work` resolves to (the DOM typing nests it).
    return navigator.locks.request(REFRESH_LOCK, work) as unknown as Promise<T>;
  }
  return work();
}
