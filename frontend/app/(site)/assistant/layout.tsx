"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { loginPathFor } from "@/lib/portal";
import { useAuthStore } from "@/store/auth-store";

// The AI chat needs a signed-in client. Lawyers and admins never get here:
// SiteShell sends them to their own area.
export default function ChatLayout({ children }: { children: React.ReactNode }) {
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const user = useAuthStore((state) => state.user);
  const router = useRouter();

  useEffect(() => {
    if (hasHydrated && !user) router.push(loginPathFor("user"));
  }, [hasHydrated, user, router]);

  if (!hasHydrated || !user) {
    return null;
  }

  return <>{children}</>;
}
