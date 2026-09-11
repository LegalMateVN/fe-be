"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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

// Xem trước file đính kèm chat (PDF/DOCX/TXT/ảnh) NGAY TRONG panel bên phải —
// tái dùng đúng panel trượt đang dùng cho "xem nguồn trích dẫn" (activeCitation
// trong chat-interface.tsx), thay vì mở tab mới. Khác DocumentCitationViewer
// (chỉ nhận documentId, đọc qua DocumentModule — dành cho văn bản luật đã
// ingest): đây là file người dùng tự upload qua ChatAttachmentService, không
// có Document entity, không được BE chuẩn hoá sẵn về PDF, nên phải tự render
// theo ĐÚNG mimeType gốc — PDF qua PdfCitationViewer (dùng lại pdf.js sẵn có,
// không cần hints vì đây không phải trích dẫn cần cuộn tới đoạn cụ thể), DOCX
// qua docx-preview (vẽ trực tiếp ra HTML), TXT hiện thẳng dạng văn bản thô.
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
  const docxContainerRef = useRef<HTMLDivElement>(null);
  const isDocx = mimeType === DOCX_MIME_TYPE;

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setIsLoading(true);
      setError(null);
      setPdfData(null);
      setTextContent(null);
      setImageUrl(null);
      if (docxContainerRef.current) docxContainerRef.current.innerHTML = "";

      try {
        const url = await chatService.getAttachmentViewUrl(objectKey);
        if (cancelled) return;

        if (mimeType === "application/pdf") {
          const buffer = await (await fetch(url)).arrayBuffer();
          if (cancelled) return;
          setPdfData(buffer);
        } else if (mimeType === "text/plain") {
          const text = await (await fetch(url)).text();
          if (cancelled) return;
          setTextContent(text);
        } else if (isDocx) {
          const buffer = await (await fetch(url)).arrayBuffer();
          if (cancelled) return;
          // renderAsync tự vẽ trực tiếp vào container (không qua React state)
          // — container PHẢI đã mount sẵn lúc gọi, xem JSX bên dưới (luôn
          // render, chỉ ẩn/hiện bằng class thay vì gắn/gỡ khỏi cây).
          if (docxContainerRef.current) {
            const { renderAsync } = await import("docx-preview");
            await renderAsync(buffer, docxContainerRef.current);
          }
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
    // t đổi tham chiếu mỗi lần component cha re-render (t đặc biệt không hề
    // memo hoá — xem cùng lưu ý ở DocumentCitationViewer) — cố tình KHÔNG đưa
    // vào deps, nếu không effect sẽ tự khởi động lại (setIsLoading(true)) mỗi
    // khi ChatInterface re-render (vd SSE stream câu trả lời khác đang chạy),
    // khiến panel kẹt mãi ở "Đang tải dữ liệu..." vì chưa kịp fetch xong đã
    // bị reset lại từ đầu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [objectKey, mimeType, isDocx]);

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

      {/* Luôn render (không điều kiện theo isDocx) để ref sẵn sàng NGAY lúc
          effect ở trên gọi renderAsync — chỉ ẩn/hiện bằng class. */}
      <div
        ref={docxContainerRef}
        className={
          isDocx && !isLoading && !error
            ? "docx-preview-container overflow-x-auto"
            : "hidden"
        }
      />
    </div>
  );
}
