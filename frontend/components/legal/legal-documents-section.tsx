"use client";

import { ChevronRight, FileText } from "lucide-react";
import Link from "next/link";

import { useTranslation } from "@/hooks/use-translation";
import { interpolate } from "@/lib/i18n/translations";
import { LEGAL_DOCUMENTS, legalHref, type LegalBase } from "@/lib/legal";
import type { UserRole } from "@/types/user";

// The body of /legal ("Terms & policies" in the account menus): the
// documents that apply — a client's leave out the rules for lawyers, a
// guest sees them all — and when this account agreed to them at sign-up.
// Accounts from before sign-up asked, and admins, have no agreement on
// record and just see the links.
export function LegalDocumentsSection({
  role,
  base,
  acceptedAt,
  acceptedVersion,
}: {
  role?: UserRole;
  base: LegalBase;
  acceptedAt?: string | null;
  acceptedVersion?: string | null;
}) {
  const { t, locale } = useTranslation();
  const documents = LEGAL_DOCUMENTS.filter(
    (document) => document.slug !== "lawyer-terms" || role !== "user",
  );

  return (
    <section
      data-testid="legal-documents-section"
      className="rounded-lg border bg-card p-5 shadow-sm"
    >
      <h2 className="text-lg font-semibold">{t("legal.documentsTitle")}</h2>
      {acceptedAt && acceptedVersion && (
        <p className="mt-1 text-sm text-muted-foreground">
          {interpolate(t("legal.acceptedOn"), {
            version: acceptedVersion,
            date: new Date(acceptedAt).toLocaleDateString(
              locale === "en" ? "en-GB" : "vi-VN",
            ),
          })}
        </p>
      )}
      <ul className="mt-4 divide-y rounded-lg border">
        {documents.map((document) => (
          <li key={document.slug}>
            <Link
              href={legalHref(document.slug, base)}
              className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/50"
            >
              <FileText className="size-4 shrink-0 text-muted-foreground" />
              <span className="flex-1 font-medium">{t(document.label)}</span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
