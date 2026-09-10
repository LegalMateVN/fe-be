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
  // Gọi lại với title tài liệu ngay khi biết (null trong lúc đang tải/đổi
  // sang tài liệu khác) — để nơi gọi (trang riêng, hoặc panel trong chat) tự
  // hiển thị ở phần header của mình, không cần lặp lại logic fetch.
  onTitleChange?: (title: string | null) => void;
}

// Phần "lõi" fetch + hiển thị tài liệu nguồn, tách ra từ app/documents/[slug]/view
// để dùng lại được ở nhiều chỗ (trang xem riêng, và panel mở ngay trong khung
// chat). Luôn hiển thị qua PdfCitationViewer — BE đã chuẩn hoá MỌI tài liệu
// (PDF/DOCX/TXT) về dạng PDF để hiển thị (xem getDocumentDisplayContent),
// nên FE không cần tự dựng lại DOCX/TXT theo từng kiểu riêng như trước (từng
// khiến các file trông rời rạc, canh lề/khoảng cách không đồng nhất).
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
    // onTitleChange/t đổi tham chiếu mỗi lần component cha re-render (t đặc
    // biệt không hề memo hoá) — cố tình KHÔNG đưa vào deps để tránh fetch lại
    // toàn bộ tài liệu chỉ vì 1 re-render không liên quan, chỉ cần chạy lại
    // đúng khi chuyển sang tài liệu khác.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  return (
    // Nền xám nhạt + trang PDF nổi lên trên — giống Google Docs/Adobe
    // Reader, đồng nhất cho mọi tài liệu vì giờ luôn là cùng 1 định dạng.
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
