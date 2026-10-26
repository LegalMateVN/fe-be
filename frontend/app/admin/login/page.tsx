"use client";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";

export default function AdminLoginPage() {
  const { t } = useTranslation();
  useDocumentTitle(`${t("adminLogin.title")} · LegalMateVN Admin`);

  return (
    <AuthShell portal="admin" title={t("adminLogin.title")} subtitle={t("adminLogin.subtitle")}>
      <LoginForm
        portal="admin"
        emailLabel={t("adminLogin.emailLabel")}
        emailPlaceholder="admin@example.com"
        passwordPlaceholder={t("adminLogin.passwordPlaceholder")}
        submitLabel={t("adminLogin.submit")}
        submittingLabel={t("adminLogin.submitting")}
      />
    </AuthShell>
  );
}
