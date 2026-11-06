"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { loginPathFor } from "@/lib/portal";
import { useAuthStore } from "@/store/auth-store";

// Guards the top-up pages, which are the client's: a guest goes to the
// login page. Lawyers (whose wallet fills from their earnings) and admins
// (who have none) never get here — SiteShell sends them to their own area.
export function RequireWalletOwner({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user) router.push(loginPathFor("user"));
  }, [hasHydrated, user, router]);

  if (!hasHydrated || !user) {
    return null;
  }
  return <>{children}</>;
}
