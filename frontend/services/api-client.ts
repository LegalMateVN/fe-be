import axios, { type InternalAxiosRequestConfig } from "axios";
import { getAccessToken, refreshSession } from "@/lib/auth-session";
import { loginPathForPath } from "@/lib/portal";
import { useAuthStore } from "@/store/auth-store";
import { useLocaleStore } from "@/store/locale-store";
import type { PageMeta } from "@/types/pagination";

export const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000",
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use(
  async (config) => {
    // Refreshed first when it is about to expire (lib/auth-session.ts). The
    // session endpoints go without: they carry the cookie instead.
    const token = isSessionRequest(config)
      ? null
      : await getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // The backend translates every message (both errors and successes)
    // based on this header — see LocaleMiddleware on the backend. Without
    // this header, the backend falls back to "vi".
    config.headers["Accept-Language"] = useLocaleStore.getState().locale;
    return config;
  },
  (error) => Promise.reject(error),
);

// 401 on an ordinary request = the access token didn't pass (expired
// early, or the account was locked or deleted). Gets a new one from the
// refresh cookie and sends the request once more; when the session itself is
// over, clears it and goes to the sign-in page of the area the browser is
// in. A 401 from a session endpoint (a wrong password on /auth/login) is
// the page's to show.
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config as RetriableRequest | undefined;
    if (
      typeof window === "undefined" ||
      error.response?.status !== 401 ||
      !config ||
      isSessionRequest(config)
    ) {
      return Promise.reject(error);
    }

    if (!config._retried && useAuthStore.getState().user) {
      config._retried = true;
      const token = await refreshSession().catch(() => undefined);
      // Backend unreachable: keep the session, report this request.
      if (token === undefined) return Promise.reject(error);
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        return apiClient(config);
      }
    }

    useAuthStore.getState().clearSession();
    const loginPath = loginPathForPath(window.location.pathname);
    if (window.location.pathname !== loginPath) {
      window.location.href = loginPath;
    }
    return Promise.reject(error);
  },
);

interface RetriableRequest extends InternalAxiosRequestConfig {
  _retried?: boolean;
}

function isSessionRequest(config: InternalAxiosRequestConfig): boolean {
  return (config.url ?? "").startsWith("/auth/");
}

// The standard envelope every NestJS endpoint returns, see
// src/global/globalClass.ts on the backend. `meta` is only present on
// paginated list endpoints.
export interface ApiEnvelope<T> {
  data: T;
  statusCode: number;
  message: string;
  meta?: PageMeta;
}
