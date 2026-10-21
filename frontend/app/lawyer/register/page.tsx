"use client";

import Link from "next/link";

import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { loginPathFor } from "@/lib/portal";

export default function LawyerRegisterPage() {
  const { t } = useTranslation();
  useDocumentTitle(`${t("lawyerAuth.registerTitle")} · LegalMateVN`);

  return (
    <AuthShell portal="lawyer" title={t("lawyerAuth.registerTitle")} subtitle={t("register.lawyerHint")}>
      <RegisterForm accountType="lawyer" />
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("lawyerAuth.hasAccount")}{" "}
        <Link href={loginPathFor("lawyer")} className="font-medium text-primary hover:underline">
          {t("common.loginWord")}
        </Link>
      </p>
    </AuthShell>
  );
}
