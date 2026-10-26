"use client";

import { AccountSettings } from "@/components/account/account-settings";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";

export default function AdminAccountPage() {
  const { t } = useTranslation();
  useDocumentTitle(`${t("profile.title")} · LegalMateVN Admin`);
  return <AccountSettings />;
}
