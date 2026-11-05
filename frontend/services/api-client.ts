import axios from "axios";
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
  (config) => {
    const token = useAuthStore.getState().token;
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

// 401 = the token expired/is invalid — clears the login session and
// redirects to the sign-in page of the area the browser is in.
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (typeof window !== "undefined" && error.response?.status === 401) {
      useAuthStore.getState().logout();
      const loginPath = loginPathForPath(window.location.pathname);

      if (window.location.pathname !== loginPath) {
        window.location.href = loginPath;
      }
    }
    return Promise.reject(error);
  },
);

// The standard envelope every NestJS endpoint returns, see
// src/global/globalClass.ts on the backend. `meta` is only present on
// paginated list endpoints.
export interface ApiEnvelope<T> {
  data: T;
  statusCode: number;
  message: string;
  meta?: PageMeta;
}
