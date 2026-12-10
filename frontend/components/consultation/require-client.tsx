"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { homePathFor, loginPathFor } from "@/lib/portal";
import { useAuthStore } from "@/store/auth-store";

// The client's consultation pages. A guest signs in and comes back here; a
// lawyer has theirs in the portal (/lawyer/consultations); the admin and
// the accountant have none.
export function RequireClient({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user) {
      router.push(`${loginPathFor("user")}?next=${encodeURIComponent(pathname)}`);
    } else if (user.role === "lawyer") {
      router.replace("/lawyer/consultations");
    } else if (user.role !== "user") {
      router.push(homePathFor(user.role));
    }
  }, [hasHydrated, user, router, pathname]);

  if (!hasHydrated || user?.role !== "user") {
    return null;
  }
  return <>{children}</>;
}
