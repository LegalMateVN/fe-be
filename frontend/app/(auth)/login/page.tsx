"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { LoginForm } from "@/components/auth/login-form";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { loginPathFor, safeNextPath } from "@/lib/portal";
import { useChatStore } from "@/store/chat-store";

// Clients only: lawyers and admins have their own sign-in pages, and the
// backend refuses their accounts here (with a link to the right page).
export default function LoginPage() {
  const router = useRouter();
  const { t } = useTranslation();
  useDocumentTitle(`${t("common.loginWord")} · LegalMateVN`);

  // Back to the page that sent the guest here (?next=, e.g. a lawyer's
  // booking panel), else the home page. The AI assistant (widget or
  // /assistant) then opens on the "new conversation" screen rather than
  // automatically reopening the most recent session — fetchSessions()
  // keeps this draft (activeSessionId < 0) instead of selecting session[0].
  const handleLoggedIn = () => {
    useChatStore.getState().createNewSession();
    router.push(safeNextPath(new URLSearchParams(window.location.search).get("next")));
  };

  return (
    <AuthShell portal="user" title={t("login.title")} subtitle={t("login.subtitle")}>
      <LoginForm
        portal="user"
        submitLabel={t("common.loginWord")}
        submittingLabel={t("login.submitting")}
        onLoggedIn={handleLoggedIn}
      />
      <Suspense fallback={null}>
        <GoogleWithNext />
      </Suspense>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("login.noAccount")}{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">
          {t("common.registerWord")}
        </Link>
      </p>
      <p className="mt-3 border-t border-border pt-4 text-center text-sm text-muted-foreground">
        {t("login.lawyerPrompt")}{" "}
        <Link href={loginPathFor("lawyer")} className="font-medium text-primary hover:underline">
          {t("login.lawyerLink")}
        </Link>
      </p>
    </AuthShell>
  );
}

// Google brings the guest back to the same ?next= as the form does.
function GoogleWithNext() {
  return <GoogleSignInButton next={safeNextPath(useSearchParams().get("next"))} />;
}
