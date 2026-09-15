"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { PdfCitationViewer } from "@/components/pdf-citation-viewer";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import type { CitationHints } from "@/lib/document-viewer/citation-match";
import * as documentService from "@/services/document.service";

interface DocumentCitationViewerProps {
  documentId: number;
  hints: CitationHints;
  // Called back with the document's title as soon as it's known (null
  // while loading/switching to another document) — so the caller (a
  // dedicated page, or a panel in chat) can display it in its own header,
  // without repeating the fetch logic.
  onTitleChange?: (title: string | null) => void;
}

// The "core" fetch + display piece for a source document, extracted from
// app/documents/[slug]/view so it can be reused in multiple places (a
// dedicated viewing page, and a panel opened right in the chat window).
// Always displayed through PdfCitationViewer — the BE has normalized
// EVERY document (PDF/DOCX/TXT) to PDF for display (see
// getDocumentDisplayContent), so the FE no longer needs to render
// DOCX/TXT with its own separate renderer per type like before (which
// used to make files look inconsistent, with mismatched
// margins/spacing).
export function DocumentCitationViewer({
  documentId,
  hints,
  onTitleChange,
}: DocumentCitationViewerProps) {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfData, setPdfData] = useState<ArrayBuffer | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setIsLoading(true);
      setError(null);
      setPdfData(null);
      onTitleChange?.(null);

      try {
        const doc = await documentService.getDocument(documentId);
        if (cancelled) return;
        onTitleChange?.(doc.title);

        const content = await documentService.getDocumentDisplayContent(
          documentId,
        );
        if (cancelled) return;
        setPdfData(content);
        setIsLoading(false);
      } catch (err: unknown) {
        if (!cancelled) {
          setError(getApiErrorMessage(err) || t("adminDocuments.openError"));
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // onTitleChange/t change reference on every parent re-render (t in
    // particular is never memoized) — deliberately NOT included in deps
    // to avoid refetching the whole document just from an unrelated
    // re-render, it only needs to re-run exactly when switching to
    // another document.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  return (
    // A light gray background with the PDF page raised on top — like
    // Google Docs/Adobe Reader, consistent across every document since
    // it's now always the same format.
    <div className="rounded-lg border border-border bg-muted/40 p-3 sm:p-4">
      {isLoading && (
        <div className="flex items-center justify-center gap-2 py-24 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
          {t("adminDocuments.loading")}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
          <AlertCircle className="size-5 shrink-0" />
          {error}
        </div>
      )}

      {!isLoading && !error && pdfData && (
        <PdfCitationViewer data={pdfData} hints={hints} onError={setError} />
      )}
    </div>
  );
}
