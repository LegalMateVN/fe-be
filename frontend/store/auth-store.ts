import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuthUser } from "@/types/auth";

interface AuthState {
  user: AuthUser | null;
  // The access token lives in memory only, never in localStorage: a fresh
  // tab gets one from POST /auth/refresh, whose refresh token is an
  // HttpOnly cookie no script can read (lib/auth-session.ts).
  token: string | null;
  // true once the session of this tab is settled — the stored user read
  // back and, if there was one, its access token fetched (or the session
  // found over). Layout guards wait for it so they neither redirect a
  // signed-in person on the first render nor render a page needing login
  // without a token.
  hasHydrated: boolean;
  setSession: (token: string, user: AuthUser) => void;
  clearSession: () => void;
  updateUser: (user: AuthUser) => void;
  setHasHydrated: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      hasHydrated: false,
      setSession: (token, user) => set({ token, user }),
      clearSession: () => set({ token: null, user: null }),
      updateUser: (user) => set({ user }),
      setHasHydrated: (value) => set({ hasHydrated: value }),
    }),
    {
      name: "auth-storage",
      // Only who is signed in, so the header and the role redirects can
      // render before the token arrives. Never the token.
      partialize: (state) => ({ user: state.user }),
      // Reads back only the user too: storage written before the cookie
      // still holds a token, which must not come back into memory.
      merge: (persisted, current) => ({
        ...current,
        user: (persisted as Partial<AuthState> | undefined)?.user ?? null,
      }),
    },
  ),
);
