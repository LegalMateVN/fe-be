"use client";

import { ArrowLeft, Scale } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useTranslation } from "@/hooks/use-translation";
import { LEGAL_DOCUMENTS, LEGAL_INDEX_HREF, legalHref } from "@/lib/legal";
import { cn } from "@/lib/utils";
import type { LegalDocumentSlug } from "@/types/legal";

// The top of the legal pages (/legal and /legal/[slug]): the brand, a way
// back to wherever they were opened from (an account menu, the footer),
// and a tab per document.
export function LegalHeader({ active }: { active?: LegalDocumentSlug }) {
  const { t } = useTranslation();
  const router = useRouter();

  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push("/");
  };

  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-2.5 px-4 py-4 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <span className="rounded-lg bg-primary p-1.5">
            <Scale className="size-5 text-primary-foreground" />
          </span>
          <span className="text-lg font-bold">LegalMateVN</span>
        </Link>
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          {t("common.back")}
        </button>
      </div>
      <nav
        aria-label={t("legal.sectionTitle")}
        className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-4 sm:px-6"
      >
        <Link
          href={LEGAL_INDEX_HREF}
          aria-current={active === undefined ? "page" : undefined}
          className={tabClass(active === undefined)}
        >
          {t("legal.overview")}
        </Link>
        {LEGAL_DOCUMENTS.map((document) => (
          <Link
            key={document.slug}
            href={legalHref(document.slug)}
            aria-current={document.slug === active ? "page" : undefined}
            className={tabClass(document.slug === active)}
          >
            {t(document.label)}
          </Link>
        ))}
      </nav>
    </header>
  );
}

function tabClass(active: boolean): string {
  return cn(
    "whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
    active
      ? "border-primary text-primary"
      : "border-transparent text-muted-foreground hover:text-foreground",
  );
}
