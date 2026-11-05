"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { AccountSettings } from "@/components/account/account-settings";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { loginPathFor } from "@/lib/portal";
import { useAuthStore } from "@/store/auth-store";

// Lawyers and admins manage their account inside their own area, without
// the public site's header and footer.
const ACCOUNT_PATH = { lawyer: "/lawyer/account", admin: "/admin/account" } as const;

export default function ProfilePage() {
  const { t } = useTranslation();
  useDocumentTitle(`${t("profile.title")} · LegalMateVN`);
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const router = useRouter();

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user) {
      router.replace(loginPathFor("user"));
    } else if (user.role !== "user") {
      router.replace(ACCOUNT_PATH[user.role]);
    }
  }, [hasHydrated, user, router]);

  if (!hasHydrated || user?.role !== "user") return null;

  return (
    <div className="bg-muted/40 text-foreground">
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
        <AccountSettings />
      </div>
    </div>
  );
}
