import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuthUser } from "@/types/auth";
import { isTokenExpired } from "@/lib/jwt";

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  // true sau khi zustand/persist đọc xong localStorage — dùng để tránh các
  // layout guard redirect nhầm trong lần render đầu tiên (trước hydrate).
  hasHydrated: boolean;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
  updateUser: (user: AuthUser) => void;
  setHasHydrated: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      hasHydrated: false,
      login: (token, user) => set({ token, user }),
      logout: () => set({ token: null, user: null }),
      updateUser: (user) => set({ user }),
      setHasHydrated: (value) => set({ hasHydrated: value }),
    }),
    {
      name: "auth-storage",
      onRehydrateStorage: () => (state) => {
        // Token còn trong localStorage nhưng đã hết hạn từ trước (vd. mở lại
        // app sau >1 ngày) — dọn ngay lúc hydrate để layout guard không render
        // trang cần đăng nhập rồi mới bị 401 đá ngược lại.
        if (state?.token && isTokenExpired(state.token)) {
          state.user = null;
          state.token = null;
        }
        state?.setHasHydrated(true);
      },
    },
  ),
);
