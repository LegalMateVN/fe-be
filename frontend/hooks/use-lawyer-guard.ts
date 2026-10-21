"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { homePathFor, loginPathFor } from "@/lib/portal";
import { useAuthStore } from "@/store/auth-store";
import type { AuthUser } from "@/types/auth";

// The lawyer portal's route guard (its layout and the full-screen preview):
// guests go to the lawyer sign-in page, users and admins back to their own
// area. Returns the lawyer once it's safe to render, null until then.
export function useLawyerGuard(): AuthUser | null {
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const router = useRouter();

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user) {
      router.replace(loginPathFor("lawyer"));
    } else if (user.role !== "lawyer") {
      router.replace(homePathFor(user.role));
    }
  }, [hasHydrated, user, router]);

  return hasHydrated && user?.role === "lawyer" ? user : null;
}
