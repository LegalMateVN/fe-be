"use client";

import { useEffect, useState } from "react";

import { LegalDocumentsSection } from "@/components/legal/legal-documents-section";
import { LegalHeader } from "@/components/legal/legal-header";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import * as userService from "@/services/user.service";
import { useAuthStore } from "@/store/auth-store";

// "Terms & policies", an item of its own in every role's account menu (as
// "Legal" sits apart from the profile in big apps' account menus): the
// documents that apply to the account and its agreement at sign-up. Also
// reachable signed out, listing every document.
export default function LegalIndexPage() {
  const { t } = useTranslation();
  useDocumentTitle(`${t("legal.sectionTitle")} · LegalMateVN`);
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const userId = hasHydrated ? user?.id : undefined;
  // The agreement on record, read from the profile.
  const [acceptance, setAcceptance] = useState<{
    userId: string | number;
    at: string | null;
    version: string | null;
  } | null>(null);

  useEffect(() => {
    if (userId === undefined) return;
    let ignore = false;
    userService
      .getCurrentUser()
      .then((profile) => {
        if (!ignore) {
          setAcceptance({
            userId,
            at: profile.termsAcceptedAt ?? null,
            version: profile.termsVersion ?? null,
          });
        }
      })
      // Without it the page still lists the documents.
      .catch(() => undefined);
    return () => {
      ignore = true;
    };
  }, [userId]);

  const current = acceptance?.userId === userId ? acceptance : null;

  return (
    <>
      <LegalHeader />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold">{t("legal.sectionTitle")}</h1>
        <p className="mt-2 mb-6 text-sm text-muted-foreground">
          {t("legal.sectionSubtitle")}
        </p>
        <LegalDocumentsSection
          role={hasHydrated ? user?.role : undefined}
          acceptedAt={current?.at}
          acceptedVersion={current?.version}
        />
      </main>
    </>
  );
}
