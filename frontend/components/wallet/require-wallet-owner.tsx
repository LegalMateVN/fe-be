"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { loginPathFor } from "@/lib/portal";
import { useAuthStore } from "@/store/auth-store";

// Guards the top-up pages, which are the client's: a lawyer's wallet fills
// from their earnings and their portal has no way into the public site
// (§2), so they go back to their own wallet. A guest goes to the login
// page and an admin, who has no wallet at all, to the admin area.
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
    if (!user) {
      router.push(loginPathFor("user"));
    } else if (user.role === "admin") {
      router.push("/admin/dashboard");
    } else if (user.role === "lawyer") {
      router.push("/lawyer/wallet");
    }
  }, [hasHydrated, user, router]);

  if (!hasHydrated || !user || user.role !== "user") {
    return null;
  }
  return <>{children}</>;
}
