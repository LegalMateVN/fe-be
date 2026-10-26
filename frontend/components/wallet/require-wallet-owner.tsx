"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { loginPathFor } from "@/lib/portal";
import { useAuthStore } from "@/store/auth-store";
import type { UserRole } from "@/types/user";

// The wallet pages are for users and lawyers; a guest goes to the login page,
// an admin (who has no wallet) to the admin area.
export function RequireWalletOwner({
  children,
}: {
  children: (role: UserRole) => React.ReactNode;
}) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user) {
      router.push(loginPathFor("user"));
    } else if (user.role === "admin") {
      router.push("/admin/dashboard");
    }
  }, [hasHydrated, user, router]);

  if (!hasHydrated || !user || user.role === "admin") {
    return null;
  }
  return <>{children(user.role)}</>;
}
