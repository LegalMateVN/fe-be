"use client";

import { Loader2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { LegalMarkdown } from "@/components/legal/legal-markdown";
import { LegalTabs } from "@/components/legal/legal-tabs";
import { Button } from "@/components/ui/button";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { isLegalDocumentSlug, LEGAL_DOCUMENTS, type LegalBase, LAWYER_LEGAL_INDEX_HREF } from "@/lib/legal";
import { getLegalDocument } from "@/services/legal.service";
import type { LegalDocument } from "@/types/legal";

// One legal document, with tabs to the others. Opened from the sign-up
// forms (in a new tab, so the form keeps what was typed), the site footer
// and the legal index, in the site's frame or the lawyer portal's.
export function LegalDocumentView({ base }: { base: LegalBase }) {
  // Left-aligned in the lawyer portal, like its other pages (the portal
  // pads them); centred with its own padding in the site's frame.
  const frame = base === LAWYER_LEGAL_INDEX_HREF ? "max-w-3xl" : "mx-auto max-w-3xl px-4 py-8 sm:px-6";
  const { slug } = useParams<{ slug: string }>();
  const { t, locale } = useTranslation();
  const known = isLegalDocumentSlug(slug);
  // Bumped by "try again".
  const [attempt, setAttempt] = useState(0);
  // What was loaded, and for which document, language and attempt: a
  // different key means the page is loading.
  const key = `${slug}:${locale}:${attempt}`;
  const [loaded, setLoaded] = useState<{
    key: string;
    document?: LegalDocument;
    error?: string;
  } | null>(null);

  useEffect(() => {
    if (!isLegalDocumentSlug(slug)) return;
    let ignore = false;
    getLegalDocument(slug)
      .then((document) => {
        if (!ignore) setLoaded({ key, document });
      })
      .catch((error: unknown) => {
        if (!ignore) {
          setLoaded({
            key,
            error: getApiErrorMessage(error) || t("legal.loadError"),
          });
        }
      });
    return () => {
      ignore = true;
    };
    // `key` covers the slug, the language and a retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const current = loaded?.key === key ? loaded : null;
  const label = LEGAL_DOCUMENTS.find((document) => document.slug === slug)?.label;
  useDocumentTitle(
    `${current?.document?.title ?? (label ? t(label) : t("legal.sectionTitle"))} · LegalMateVN`,
  );

  return (
    <>
      <div className={frame}>
        <LegalTabs active={isLegalDocumentSlug(slug) ? slug : undefined} base={base} />
        <article
          data-testid="legal-document"
          className="rounded-lg border bg-card p-5 shadow-sm sm:p-8"
        >
          {!known ? (
            <p className="text-muted-foreground">{t("legal.notFound")}</p>
          ) : current?.document ? (
            <>
              <h1 className="mb-1 text-2xl font-bold">
                {current.document.title}
              </h1>
              <LegalMarkdown content={current.document.content} />
            </>
          ) : current?.error ? (
            <div className="space-y-3">
              <p role="alert" className="text-destructive">
                {current.error}
              </p>
              <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
                {t("legal.retry")}
              </Button>
            </div>
          ) : (
            <div className="flex justify-center py-10">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          )}
        </article>
      </div>
    </>
  );
}
