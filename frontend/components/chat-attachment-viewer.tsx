"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { PdfCitationViewer } from "@/components/pdf-citation-viewer";
import { useTranslation } from "@/hooks/use-translation";
import * as chatService from "@/services/chat.service";

interface ChatAttachmentViewerProps {
  objectKey: string;
  fileName: string;
  mimeType: string;
}

const DOCX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// Previews a chat attachment (PDF/DOCX/TXT/image) RIGHT IN the side panel
// — reuses the exact same sliding panel used for "view citation source"
// (activeCitation in chat-interface.tsx), instead of opening a new tab.
// Unlike DocumentCitationViewer (only takes a documentId, read through
// DocumentModule — for ingested legal documents): this is a file the user
// uploaded themselves via ChatAttachmentService, with no dedicated
// Document entity, but the BE (ChatAttachmentService.getDisplayContent)
// still converts DOCX to PDF itself through the SAME LibreOffice pipeline
// DocumentModule uses — so here DOCX/PDF share PdfCitationViewer (pdf.js),
// no more need for docx-preview (renders its own HTML, much lower
// quality/zoom). Only TXT/images still render separately since a browser
// can already view them directly, no conversion needed.
export function ChatAttachmentViewer({
  objectKey,
  fileName,
  mimeType,
}: ChatAttachmentViewerProps) {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfData, setPdfData] = useState<ArrayBuffer | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const isPdfLike = mimeType === "application/pdf" || mimeType === DOCX_MIME_TYPE;

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setIsLoading(true);
      setError(null);
      setPdfData(null);
      setTextContent(null);
      setImageUrl(null);

      try {
        const url = await chatService.getAttachmentViewUrl(objectKey);
        if (cancelled) return;

        if (isPdfLike) {
          // DOCX comes through here too — the BE has already converted
          // it to a real PDF before returning it (Content-Type:
          // application/pdf), see ChatAttachmentService.
          const buffer = await (await fetch(url)).arrayBuffer();
          if (cancelled) return;
          setPdfData(buffer);
        } else if (mimeType === "text/plain") {
          const text = await (await fetch(url)).text();
          if (cancelled) return;
          setTextContent(text);
        } else if (mimeType.startsWith("image/")) {
          setImageUrl(url);
        } else {
          throw new Error(t("chat.attachmentPreviewUnsupported"));
        }

        if (!cancelled) setIsLoading(false);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : t("chat.attachmentPreviewError"),
          );
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // t changes reference on every parent re-render (t in particular is
    // never memoized — see the same note in DocumentCitationViewer) —
    // deliberately NOT included in deps, otherwise the effect would
    // restart itself (setIsLoading(true)) on every ChatInterface
    // re-render (e.g. another answer's SSE stream running), leaving the
    // panel stuck forever on "Loading..." since it keeps getting reset
    // before the fetch finishes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [objectKey, mimeType, isPdfLike]);

  return (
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
        <PdfCitationViewer data={pdfData} hints={{}} onError={setError} />
      )}

      {!isLoading && !error && textContent !== null && (
        <pre className="whitespace-pre-wrap break-words rounded-lg bg-background p-4 text-sm text-foreground shadow-sm">
          {textContent}
        </pre>
      )}

      {!isLoading && !error && imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={fileName}
          className="h-auto w-full rounded-lg"
        />
      )}
    </div>
  );
}
