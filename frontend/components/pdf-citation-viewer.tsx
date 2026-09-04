"use client";

import { useEffect, useRef, useState } from "react";

import {
  findCitationMatch,
  flattenTextNodes,
  hasCitationHints,
  highlightAndScroll,
  type CitationHints,
} from "@/lib/document-viewer/citation-match";

interface PdfCitationViewerProps {
  data: ArrayBuffer;
  hints: CitationHints;
  onError: (message: string) => void;
}

// Tự vẽ lại PDF bằng pdf.js (canvas cho từng trang) thay vì mở URL PDF thô —
// chỉ có cách này mới chèn được 1 lớp text vô hình đè lên canvas để tìm và
// highlight đúng đoạn đã trích, việc trình duyệt tự render PDF (thẻ <embed>/
// URL trực tiếp) không cho phép can thiệp vào bên trong.
export function PdfCitationViewer({ data, hints, onError }: PdfCitationViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isRendering, setIsRendering] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;

    (async () => {
      try {
        const pdfjsLib = await import("pdfjs-dist");
        // File tĩnh copy tay từ node_modules/pdfjs-dist/build/pdf.worker.min.mjs
        // (xem public/pdf.worker.min.mjs) — nâng cấp version pdfjs-dist phải
        // copy lại file này, worker version lệch với thư viện sẽ lỗi runtime.
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        // ArrayBuffer bị pdf.js "detach" (transfer sang worker) sau khi
        // dùng — truyền 1 bản copy để tránh lỗi nếu component re-render.
        const loadingTask = pdfjsLib.getDocument({ data: data.slice(0) });
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        const baseScale = 1.3;
        const outputScale = window.devicePixelRatio || 1;

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          if (cancelled) return;

          const page = await pdf.getPage(pageNumber);
          const viewport = page.getViewport({ scale: baseScale });

          const pageWrapper = document.createElement("div");
          pageWrapper.style.position = "relative";
          pageWrapper.style.width = `${Math.floor(viewport.width)}px`;
          pageWrapper.style.height = `${Math.floor(viewport.height)}px`;
          pageWrapper.style.margin = "0 auto 16px";
          pageWrapper.style.boxShadow = "0 1px 4px rgba(0,0,0,0.15)";

          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width * outputScale);
          canvas.height = Math.floor(viewport.height * outputScale);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          canvas.style.display = "block";
          pageWrapper.appendChild(canvas);

          const textLayer = document.createElement("div");
          textLayer.style.position = "absolute";
          textLayer.style.inset = "0";
          textLayer.style.overflow = "hidden";
          textLayer.style.lineHeight = "1";
          textLayer.style.pointerEvents = "none";
          pageWrapper.appendChild(textLayer);

          container.appendChild(pageWrapper);

          const ctx = canvas.getContext("2d");
          if (!ctx) continue;
          const transform =
            outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;
          await page.render({ canvasContext: ctx, viewport, transform }).promise;
          if (cancelled) return;

          const textContent = await page.getTextContent();
          for (const item of textContent.items) {
            if (!("str" in item) || !item.str) continue;

            // Công thức đặt vị trí span text theo đúng cách pdf.js tự dùng
            // cho text layer của nó (text_layer.js appendText) — fontAscent
            // xấp xỉ 80% fontHeight, đủ để lớp text vô hình (chỉ phục vụ tìm
            // kiếm/highlight, không cần chọn chữ) nằm đúng vị trí trên canvas.
            const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
            const angle = Math.atan2(tx[1], tx[0]);
            const fontHeight = Math.hypot(tx[2], tx[3]);
            const fontAscent = fontHeight * 0.8;

            const left = angle === 0 ? tx[4] : tx[4] + fontAscent * Math.sin(angle);
            const top =
              angle === 0
                ? tx[5] - fontAscent
                : tx[5] - fontAscent * Math.cos(angle);

            const span = document.createElement("span");
            span.textContent = item.str;
            span.style.position = "absolute";
            span.style.left = `${left}px`;
            span.style.top = `${top}px`;
            span.style.fontSize = `${fontHeight}px`;
            span.style.lineHeight = "1";
            span.style.whiteSpace = "pre";
            span.style.color = "transparent";
            span.style.transformOrigin = "0% 0%";
            if (angle !== 0) {
              span.style.transform = `rotate(${angle}rad)`;
            }
            textLayer.appendChild(span);
          }
        }

        if (!cancelled) setIsRendering(false);

        if (!cancelled && hasCitationHints(hints)) {
          const flattened = flattenTextNodes(container);
          const match = findCitationMatch(flattened, hints);
          if (match) {
            // Đợi 1 tick để layout ổn định trước khi cuộn.
            requestAnimationFrame(() => highlightAndScroll(flattened, match));
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error(err);
          onError("Không thể hiển thị tài liệu PDF.");
        }
      }
    })();

    return () => {
      cancelled = true;
      if (container) container.innerHTML = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  return (
    <div>
      {isRendering && (
        <div className="py-12 text-center text-sm text-muted-foreground">
          Đang tải tài liệu...
        </div>
      )}
      <div ref={containerRef} />
    </div>
  );
}
