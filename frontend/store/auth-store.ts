import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuthUser } from "@/types/auth";
import { isTokenExpired } from "@/lib/jwt";

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  // true once zustand/persist has finished reading localStorage — used to
  // avoid layout guards wrongly redirecting on the very first render
  // (before hydration).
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
        // A token still in localStorage but already expired (e.g.
        // reopening the app after >1 day) — cleared right at hydration so
        // a layout guard doesn't render a page that needs login only to
        // get kicked back out by a 401.
        if (state?.token && isTokenExpired(state.token)) {
          state.user = null;
          state.token = null;
        }
        state?.setHasHydrated(true);
      },
    },
  ),
);
