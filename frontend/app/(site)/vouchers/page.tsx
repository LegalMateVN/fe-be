"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { VoucherWallet } from "@/components/voucher/voucher-wallet";
import { loginPathFor } from "@/lib/portal";
import { useAuthStore } from "@/store/auth-store";

// The client's "Ví voucher" (accountant-voucher.md § B7, V2). Clients only:
// a lawyer can't hire a lawyer, so SiteShell sends them to their portal.
export default function VouchersPage() {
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
  return (
    <div className="bg-muted/40 text-foreground">
      {/* Extra bottom room on phones so the floating AI button doesn't sit
          on the pagination. */}
      <div className="mx-auto w-full max-w-5xl px-4 pt-6 pb-24 sm:px-6 sm:pb-6 lg:px-8">
        <VoucherWallet />
      </div>
    </div>
  );
}
