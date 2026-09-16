"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const user = useAuthStore((state) => state.user);
  const router = useRouter();

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user) {
      router.push("/login");
      return;
    }
    // Admin is managed separately under /admin, it doesn't share the
    // chat UI.
    if (user.role === "admin") {
      router.push("/admin/dashboard");
    }
  }, [hasHydrated, user, router]);

  if (!hasHydrated || !user || user.role === "admin") {
    return null;
  }

  return <>{children}</>;
}
