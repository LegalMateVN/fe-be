"use client";

import Link from "next/link";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { LAWYER_REGISTER_HREF } from "@/components/site/site-header";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { loginPathFor } from "@/lib/portal";

export default function LawyerLoginPage() {
  const { t } = useTranslation();
  useDocumentTitle(`${t("lawyerAuth.loginTitle")} · LegalMateVN`);

  return (
    <AuthShell portal="lawyer" title={t("lawyerAuth.loginTitle")} subtitle={t("lawyerAuth.loginSubtitle")}>
      <LoginForm
        portal="lawyer"
        submitLabel={t("common.loginWord")}
        submittingLabel={t("login.submitting")}
      />
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("lawyerAuth.noAccount")}{" "}
        <Link href={LAWYER_REGISTER_HREF} className="font-medium text-primary hover:underline">
          {t("common.registerWord")}
        </Link>
      </p>
      <p className="mt-3 border-t border-border pt-4 text-center text-sm text-muted-foreground">
        {t("lawyerAuth.clientPrompt")}{" "}
        <Link href={loginPathFor("user")} className="font-medium text-primary hover:underline">
          {t("lawyerAuth.clientLink")}
        </Link>
      </p>
    </AuthShell>
  );
}
