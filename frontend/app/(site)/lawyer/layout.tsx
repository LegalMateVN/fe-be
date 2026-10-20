"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuthStore } from "@/store/auth-store";

// The lawyer's own area, under the shared site header (SiteShell), whose
// account menu links back here ("Khu vực luật sư"). Lawyers don't use the
// user AI chat, the same way admins live under /admin.
export default function LawyerLayout({ children }: LayoutProps<"/lawyer">) {
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const router = useRouter();

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user) {
      router.push("/login");
      return;
    }
    if (user.role === "admin") {
      router.push("/admin/dashboard");
    } else if (user.role !== "lawyer") {
      router.push("/");
    }
  }, [hasHydrated, user, router]);

  if (!hasHydrated || !user || user.role !== "lawyer") {
    return null;
  }

  return (
    <div className="bg-muted/40">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </div>
    </div>
  );
}
