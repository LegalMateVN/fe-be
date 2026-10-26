"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { WithdrawPanel } from "@/components/wallet/withdraw-panel";
import { useTranslation } from "@/hooks/use-translation";
import { loginPathFor } from "@/lib/portal";
import { useAuthStore } from "@/store/auth-store";

// A client asking to be paid out. Lawyers do it in the portal
// (/lawyer/withdraw); admins have no wallet.
export default function WithdrawPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user) {
      router.push(loginPathFor("user"));
    } else if (user.role === "lawyer") {
      router.replace("/lawyer/withdraw");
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
      <div className="mx-auto w-full max-w-3xl px-4 pt-6 pb-24 sm:px-6 sm:pb-6 lg:px-8">
        <Link
          href="/wallet"
          className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground underline underline-offset-4 transition-colors hover:text-primary"
        >
          <ArrowLeft className="size-4" />
          {t("withdrawal.backToWallet")}
        </Link>
        <WithdrawPanel />
      </div>
    </div>
  );
}
