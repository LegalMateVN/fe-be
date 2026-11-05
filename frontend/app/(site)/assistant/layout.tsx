"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { homePathFor, loginPathFor } from "@/lib/portal";
import { useAuthStore } from "@/store/auth-store";

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const user = useAuthStore((state) => state.user);
  const router = useRouter();

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user) {
      router.push(loginPathFor("user"));
      return;
    }
    // Admin is managed separately under /admin and lawyers under /lawyer —
    // neither shares the chat UI.
    if (user.role !== "user") {
      router.push(homePathFor(user.role));
    }
  }, [hasHydrated, user, router]);

  if (!hasHydrated || !user || user.role !== "user") {
    return null;
  }

  return <>{children}</>;
}
