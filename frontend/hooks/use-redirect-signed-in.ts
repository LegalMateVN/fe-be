"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { homePathFor } from "@/lib/portal";
import { useAuthStore } from "@/store/auth-store";

// The sign-in and sign-up pages are for guests: someone already signed in
// goes to their own area, whichever role's page they opened — switching
// accounts starts with signing out there. Checked on arrival only (the user
// is read, not subscribed to): after a sign-in, the form decides where to go.
export function useRedirectSignedIn(): void {
  const router = useRouter();
  const hasHydrated = useAuthStore((state) => state.hasHydrated);

  useEffect(() => {
    if (!hasHydrated) return;
    const { user } = useAuthStore.getState();
    if (user) router.replace(homePathFor(user.role));
  }, [hasHydrated, router]);
}
