import axios from "axios";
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
    // Backend dịch mọi message (lỗi lẫn thành công) theo header này — xem
    // LocaleMiddleware bên backend. Không có header thì backend fallback "vi".
    config.headers["Accept-Language"] = useLocaleStore.getState().locale;
    return config;
  },
  (error) => Promise.reject(error),
);

// 401 = token hết hạn/không hợp lệ — dọn phiên đăng nhập và đưa về trang login.
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (typeof window !== "undefined" && error.response?.status === 401) {
      useAuthStore.getState().logout();
      const loginPath = window.location.pathname.startsWith("/admin")
        ? "/admin/login"
        : "/login";

      if (window.location.pathname !== loginPath) {
        window.location.href = loginPath;
      }
    }
    return Promise.reject(error);
  },
);

// Envelope chuẩn mà mọi endpoint NestJS trả về, xem src/global/globalClass.ts bên backend.
// `meta` chỉ có mặt ở các endpoint danh sách có phân trang.
export interface ApiEnvelope<T> {
  data: T;
  statusCode: number;
  message: string;
  meta?: PageMeta;
}
