"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { RegisterForm } from "@/components/auth/register-form";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { LAWYER_REGISTER_HREF } from "@/components/site/site-header";

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <ClientRegisterPage />
    </Suspense>
  );
}

// Client accounts only; lawyers sign up in their own area.
function ClientRegisterPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation();
  useDocumentTitle(`${t("common.registerWord")} · LegalMateVN`);
  // Old "register as a lawyer" links pointed here with ?type=lawyer.
  const isLawyerLink = searchParams.get("type") === "lawyer";

  useEffect(() => {
    if (isLawyerLink) router.replace(LAWYER_REGISTER_HREF);
  }, [isLawyerLink, router]);

  if (isLawyerLink) return null;

  return (
    <AuthShell portal="user" title={t("register.title")} subtitle={t("register.subtitle")}>
      <RegisterForm accountType="user" />
      <GoogleSignInButton />

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("register.hasAccount")}{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          {t("common.loginWord")}
        </Link>
      </p>
      <p className="mt-3 border-t border-border pt-4 text-center text-sm text-muted-foreground">
        {t("login.lawyerPrompt")}{" "}
        <Link href={LAWYER_REGISTER_HREF} className="font-medium text-primary hover:underline">
          {t("register.lawyerLink")}
        </Link>
      </p>
    </AuthShell>
  );
}
