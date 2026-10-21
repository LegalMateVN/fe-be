"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { WalletContent } from "@/components/wallet/wallet-content";
import { loginPathFor } from "@/lib/portal";
import { useAuthStore } from "@/store/auth-store";

// The client's wallet. Lawyers have theirs in the portal (/lawyer/wallet);
// admins have none.
export default function WalletPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user) {
      router.push(loginPathFor("user"));
    } else if (user.role === "lawyer") {
      router.replace("/lawyer/wallet");
    } else if (user.role === "admin") {
      router.push("/admin/dashboard");
    }
  }, [hasHydrated, user, router]);

  if (!hasHydrated || user?.role !== "user") {
    return null;
  }
  return (
    <div className="bg-muted/40 text-foreground">
      {/* Extra bottom room on phones so the floating AI button doesn't sit
          on the pagination. */}
      <div className="mx-auto w-full max-w-5xl px-4 pt-6 pb-24 sm:px-6 sm:pb-6 lg:px-8">
        <WalletContent isLawyer={false} />
      </div>
    </div>
  );
}
