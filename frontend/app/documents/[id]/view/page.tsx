"use client";

import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { renderAsync } from "docx-preview";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

import { PdfCitationViewer } from "@/components/pdf-citation-viewer";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import {
  findCitationMatch,
  flattenTextNodes,
  hasCitationHints,
  highlightAndScroll,
  type CitationHints,
} from "@/lib/document-viewer/citation-match";
import * as documentService from "@/services/document.service";
import { useAuthStore } from "@/store/auth-store";
import { isDocxMimeType } from "@/types/document";

type RenderMode = "pdf" | "docx" | "text" | null;

// Route dùng chung cho MỌI user đã đăng nhập (khác /admin/documents/[id]/view
// chỉ dành cho Admin) — mở ra khi bấm vào 1 nguồn trích dẫn trong khung chat.
// Nhận thêm query param article/clause/point (hoặc q, khi citation không có
// Điều/Khoản) để tự tìm & cuộn tới đúng đoạn đã trích trong nội dung tài
// liệu (xem lib/document-viewer/citation-match.ts).
export default function DocumentViewPage() {
  return (
    <Suspense fallback={null}>
      <DocumentViewContent />
    </Suspense>
  );
}

function DocumentViewContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);

  const [title, setTitle] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [renderMode, setRenderMode] = useState<RenderMode>(null);
  const [pdfData, setPdfData] = useState<ArrayBuffer | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const isAuthorized = hasHydrated && Boolean(user);

  const hints: CitationHints = {
    article: searchParams.get("article"),
    clause: searchParams.get("clause"),
    point: searchParams.get("point"),
    q: searchParams.get("q"),
  };

  useEffect(() => {
    if (!hasHydrated) return;
    if (!user) {
      router.replace("/login");
    }
  }, [hasHydrated, user, router]);

  useEffect(() => {
    if (!isAuthorized) return;

    const id = Number(params.id);
    let cancelled = false;

    (async () => {
      setIsLoading(true);
      setError(null);
      setRenderMode(null);
      setPdfData(null);

      try {
        const doc = await documentService.getDocument(id);
        if (cancelled) return;
        setTitle(doc.title);

        if (doc.mimeType.startsWith("application/pdf")) {
          const content = await documentService.getDocumentContent(id);
          if (cancelled) return;
          setRenderMode("pdf");
          setPdfData(content);
          setIsLoading(false);
          return;
        }

        if (isDocxMimeType(doc.mimeType)) {
          const content = await documentService.getDocumentContent(id);
          if (cancelled) return;
          setRenderMode("docx");
          if (containerRef.current) {
            containerRef.current.innerHTML = "";
            await renderAsync(new Blob([content]), containerRef.current);
          }
          if (cancelled) return;
          setIsLoading(false);
          return;
        }

        // TXT hoặc các định dạng khác -> hiển thị dạng text thô.
        const content = await documentService.getDocumentContent(id);
        if (cancelled) return;
        const text = new TextDecoder("utf-8").decode(content);
        setRenderMode("text");
        if (containerRef.current) {
          containerRef.current.textContent = text;
        }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthorized, params.id]);

  // Tìm & cuộn tới đoạn trích TÁCH RIÊNG khỏi effect load nội dung ở trên,
  // chạy trong 1 effect độc lập theo dõi isLoading/renderMode/error — effect
  // chỉ chạy SAU khi React đã commit xong DOM (container hết "hidden"), thay
  // vì gọi trực tiếp ngay sau setIsLoading(false) trong hàm async ở trên.
  // Trước đây gọi trực tiếp thế đôi khi bị race: requestAnimationFrame chạy
  // trước khi React kịp render lại để bỏ class "hidden" (display:none) khỏi
  // container, khiến scrollIntoView() không có tác dụng gì (item vẫn nằm
  // trong 1 phần tử display:none) -> trang đứng yên ở đầu file, hên xui tuỳ
  // tốc độ commit của React từng lần.
  useEffect(() => {
    if (isLoading || error) return;
    if (renderMode !== "docx" && renderMode !== "text") return;
    if (!hasCitationHints(hints) || !containerRef.current) return;

    const raf = requestAnimationFrame(() => {
      if (!containerRef.current) return;
      const flattened = flattenTextNodes(containerRef.current);
      const match = findCitationMatch(flattened, hints);
      if (match) highlightAndScroll(flattened, match);
    });

    return () => cancelAnimationFrame(raf);
    // hints là object mới mỗi lần render (đọc trực tiếp từ searchParams) —
    // cố tình KHÔNG đưa vào deps để tránh chạy lại mỗi lần re-render không
    // liên quan, chỉ cần chạy đúng 1 lần khi nội dung tài liệu load xong.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, error, renderMode]);

  if (!isAuthorized) {
    return null;
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b bg-background px-4 shadow-sm">
        <Link
          href="/"
          className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          {t("common.back")}
        </Link>
        <span className="truncate text-sm font-medium text-foreground">
          {title}
        </span>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-8">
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

        {!error && renderMode === "pdf" && pdfData && (
          <PdfCitationViewer data={pdfData} hints={hints} onError={setError} />
        )}

        <div
          ref={containerRef}
          className={
            isLoading || error || renderMode === "pdf"
              ? "hidden"
              : renderMode === "text"
                ? "whitespace-pre-wrap break-words rounded-lg border border-border bg-background p-4 text-sm leading-relaxed"
                : undefined
          }
        />
      </div>
    </div>
  );
}
