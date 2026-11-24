"use client";

import Link from "next/link";

import { useTranslation } from "@/hooks/use-translation";
import { LEGAL_DOCUMENTS, legalHref, type LegalBase } from "@/lib/legal";
import { cn } from "@/lib/utils";
import type { LegalDocumentSlug } from "@/types/legal";

// A tab per document over the legal pages, inside the site's or the lawyer
// portal's frame (`base` is where those pages live).
export function LegalTabs({ active, base }: { active?: LegalDocumentSlug; base: LegalBase }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t("legal.sectionTitle")} className="mb-6 flex gap-1 overflow-x-auto border-b">
      <Link href={base} aria-current={active === undefined ? "page" : undefined} className={tabClass(active === undefined)}>
        {t("legal.overview")}
      </Link>
      {LEGAL_DOCUMENTS.map((document) => (
        <Link
          key={document.slug}
          href={legalHref(document.slug, base)}
          aria-current={document.slug === active ? "page" : undefined}
          className={tabClass(document.slug === active)}
        >
          {t(document.label)}
        </Link>
      ))}
    </nav>
  );
}

function tabClass(active: boolean): string {
  return cn(
    "-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
    active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
  );
}
