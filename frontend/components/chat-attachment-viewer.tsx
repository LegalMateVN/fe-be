"use client";

import { AlertCircle, Loader2, Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { PdfCitationViewer } from "@/components/pdf-citation-viewer";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import * as chatService from "@/services/chat.service";

interface ChatAttachmentViewerProps {
  objectKey: string;
  fileName: string;
  mimeType: string;
}

const DOCX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// Cùng ngưỡng với PdfCitationViewer (xem MIN_ZOOM/MAX_ZOOM/ZOOM_STEP ở đó) để
// 2 khung xem trong chat cảm giác đồng nhất, dù cơ chế zoom khác hẳn nhau.
const DOCX_MIN_ZOOM = 0.6;
const DOCX_MAX_ZOOM = 3;
const DOCX_ZOOM_STEP = 1.25;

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
  const [docxZoom, setDocxZoom] = useState(1);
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
      setDocxZoom(1);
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

      {isDocx && !isLoading && !error && (
        // docx-preview vẽ ra HTML thường (không phải canvas như PDF) — dùng
        // CSS `zoom` thay vì `transform: scale()` vì `zoom` khiến trình duyệt
        // TỰ TÍNH LẠI layout ở kích thước mới (kể cả overflow/scroll), trong
        // khi `transform: scale()` chỉ phóng to hình ảnh mà không đổi kích
        // thước chiếm chỗ thực sự, gây cắt viền/tràn nội dung.
        <div className="sticky top-0 z-10 mb-2 flex items-center justify-end gap-1 rounded-b-md bg-background/95 py-1 backdrop-blur-sm">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            disabled={docxZoom <= DOCX_MIN_ZOOM}
            onClick={() =>
              setDocxZoom((z) => Math.max(z / DOCX_ZOOM_STEP, DOCX_MIN_ZOOM))
            }
          >
            <Minus />
          </Button>
          <span className="min-w-10 text-center text-xs text-muted-foreground">
            {Math.round(docxZoom * 100)}%
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            disabled={docxZoom >= DOCX_MAX_ZOOM}
            onClick={() =>
              setDocxZoom((z) => Math.min(z * DOCX_ZOOM_STEP, DOCX_MAX_ZOOM))
            }
          >
            <Plus />
          </Button>
        </div>
      )}

      {/* Luôn render (không điều kiện theo isDocx) để ref sẵn sàng NGAY lúc
          effect ở trên gọi renderAsync — chỉ ẩn/hiện bằng class. */}
      <div
        ref={docxContainerRef}
        style={isDocx ? { zoom: docxZoom } : undefined}
        className={
          isDocx && !isLoading && !error
            ? "docx-preview-container overflow-x-auto"
            : "hidden"
        }
      />
    </div>
  );
}
