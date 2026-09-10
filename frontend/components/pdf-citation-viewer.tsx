"use client";

import { Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

import { Button } from "@/components/ui/button";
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

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 3;
const ZOOM_STEP = 1.25;

interface ScrollAnchor {
  pageNumber: number;
  // Tỉ lệ (0 = đỉnh trang trùng đỉnh khung cuộn) — dùng để cuộn lại ĐÚNG vị
  // trí tương đối sau khi đổi zoom (kích thước từng trang đổi hết), thay vì
  // giữ nguyên scrollTop cũ (vô nghĩa vì layout đã đổi) hay bỏ mặc về đỉnh.
  fraction: number;
}

function findScrollableAncestor(el: HTMLElement): HTMLElement | null {
  let node = el.parentElement;
  while (node) {
    const style = window.getComputedStyle(node);
    if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

function captureScrollAnchor(container: HTMLElement): ScrollAnchor | null {
  const scroller = findScrollableAncestor(container);
  if (!scroller) return null;
  const scrollerTop = scroller.getBoundingClientRect().top;

  for (const child of Array.from(container.children)) {
    const rect = child.getBoundingClientRect();
    if (rect.bottom > scrollerTop) {
      return {
        pageNumber: Number((child as HTMLElement).dataset.pageNumber),
        fraction: (scrollerTop - rect.top) / rect.height,
      };
    }
  }
  return null;
}

function restoreScrollAnchor(container: HTMLElement, anchor: ScrollAnchor): void {
  const scroller = findScrollableAncestor(container);
  const wrapper = container.querySelector<HTMLElement>(
    `[data-page-number="${anchor.pageNumber}"]`,
  );
  if (!scroller || !wrapper) return;

  const scrollerTop = scroller.getBoundingClientRect().top;
  const wrapperRect = wrapper.getBoundingClientRect();
  const desiredTop = wrapperRect.top + anchor.fraction * wrapperRect.height;
  scroller.scrollTop += desiredTop - scrollerTop;
}

// Thanh cuộn ngang RIÊNG, ghim ở đáy khung nhìn (xem JSX cuối component) —
// containerRef vẫn tự overflow-x-auto để vuốt/kéo được, nhưng thanh cuộn
// NGUYÊN BẢN của nó nằm ở đáy containerRef, tức là đáy của TOÀN BỘ tài liệu
// (containerRef cao bằng tổng chiều cao mọi trang cộng lại, cuộn dọc lại do
// 1 ancestor NGOÀI xử lý) — hàng chục ngàn px bên dưới khung nhìn hiện tại,
// coi như vô dụng khi đang xem 1 trang bất kỳ giữa tài liệu. Thanh giả này
// chỉ là 1 dải overflow-x-auto cao vài px, chứa 1 spacer rộng đúng bằng
// scrollWidth thật của containerRef để tạo ra đúng "tầm" cuộn ngang tương
// ứng, rồi đồng bộ 2 chiều scrollLeft với containerRef qua onScroll.
function syncHorizontalScrollbar(
  container: HTMLElement,
  bar: HTMLElement,
  spacer: HTMLElement,
): void {
  const hasOverflow = container.scrollWidth > container.clientWidth + 1;
  bar.style.height = hasOverflow ? "14px" : "0px";
  spacer.style.width = `${container.scrollWidth}px`;
}

// Tính TRỰC TIẾP scrollTop cần để đặt target lên GẦN ĐỈNH khung cuộn (chừa 1
// khoảng đệm bằng chiều cao thanh công cụ zoom sticky, topPadding) bằng
// getBoundingClientRect — KHÔNG dùng target.scrollIntoView() để "đo rồi
// khôi phục" như trước nữa: scrollIntoView() có thể tự cuộn CẢ những khung
// cha bao NGOÀI scroller (nếu có) để đưa target vào tầm nhìn, nhưng hàm cũ
// chỉ đo/khôi phục lại đúng scrollTop của scroller — phần khung ngoài bị
// scrollIntoView() cuộn lệch thì không có gì trả lại, cộng dồn với animation
// cuộn scroller ngay sau đó thành CUỘN QUÁ ĐÀ (đúng bug đã gặp). Tính tay
// bằng toạ độ tuyệt đối thì chỉ đụng đúng 1 chỗ duy nhất: scrollTop của
// chính scroller, không có tác dụng phụ nào khác.
function computeTopAlignedScrollTop(
  scroller: HTMLElement,
  target: Element,
  topPadding: number,
): number {
  const scrollerRect = scroller.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  return scroller.scrollTop + (targetRect.top - scrollerRect.top) - topPadding;
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}

// Tự làm animation cuộn bằng rAF thay vì scrollIntoView({behavior:"smooth"})
// — API mượt có sẵn của trình duyệt bị chính HĐH/trình duyệt ÉP về tức thì
// khi người dùng bật "giảm hiệu ứng chuyển động" (prefers-reduced-motion),
// lúc đó behavior:"smooth" âm thầm biến thành y hệt behavior:"auto" (nhảy 1
// phát) mà code không hề hay biết. Tự tween scrollTop thì luôn hiển thị
// hiệu ứng lăn như mong muốn, không phụ thuộc cài đặt hệ thống của người xem.
//
// Nhận thêm `isCancelled` — effect gọi hàm này có thể bị 1 lượt effect MỚI
// hơn thế chỗ giữa chừng (vd ResizeObserver phát hiện container đổi bề rộng
// ngay khi tài liệu vừa hiện đủ nội dung để lộ thanh cuộn dọc, tự kích hoạt
// 1 lượt vẽ lại mới) — lượt cũ vẫn còn 1 vòng lặp rAF đang bay giữa chừng
// KHÔNG tự biết mình đã bị thay thế nếu không được hỏi, cứ tiếp tục chỉnh
// scrollTop ĐÈ LÊN kết quả của lượt mới ngay sau đó, tạo đúng cảm giác "cuộn
// bị lố" (2 lượt tranh nhau, lượt cũ thắng ở khung hình cuối cùng vì nó lỡ
// chạy xong SAU). Dừng ngay khi phát hiện bị huỷ để chỉ còn đúng 1 lượt toàn
// quyền quyết định scrollTop.
function animateScrollTo(
  scroller: HTMLElement,
  targetTop: number,
  isCancelled: () => boolean,
  duration = 700,
): Promise<void> {
  return new Promise((resolve) => {
    const startTop = scroller.scrollTop;
    const delta = targetTop - startTop;
    if (Math.abs(delta) < 1 || isCancelled()) {
      resolve();
      return;
    }
    const startTime = performance.now();

    const step = (now: number) => {
      if (isCancelled()) {
        resolve();
        return;
      }
      const progress = Math.min((now - startTime) / duration, 1);
      scroller.scrollTop = startTop + delta * easeInOutQuad(progress);
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        resolve();
      }
    };

    requestAnimationFrame(step);
  });
}

// requestIdleCallback thay vì setTimeout(0) — trình duyệt tự chọn lúc rảnh
// thật sự để chạy (nhường ưu tiên cho animation/scroll đang chạy), không cố
// định 1 nhịp ngắn rồi lập tức tranh chấp main thread ngay với việc vẽ canvas
// trang kế tiếp (vốn khá nặng), nguyên nhân khiến hiệu ứng cuộn mượt dễ bị
// khựng/nhảy khung hình giữa chừng.
function yieldToIdle(): Promise<void> {
  return new Promise((resolve) => {
    const w = window as Window & {
      requestIdleCallback?: (
        callback: () => void,
        opts?: { timeout: number },
      ) => number;
    };
    if (typeof w.requestIdleCallback === "function") {
      w.requestIdleCallback(() => resolve(), { timeout: 200 });
    } else {
      setTimeout(resolve, 50);
    }
  });
}

// Tự vẽ lại PDF bằng pdf.js (canvas cho từng trang) thay vì mở URL PDF thô —
// chỉ có cách này mới chèn được 1 lớp text vô hình đè lên canvas để tìm và
// highlight đúng đoạn đã trích, việc trình duyệt tự render PDF (thẻ <embed>/
// URL trực tiếp) không cho phép can thiệp vào bên trong.
export function PdfCitationViewer({ data, hints, onError }: PdfCitationViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Đo chiều cao thực tế của thanh công cụ zoom (sticky, đè lên đỉnh khung
  // cuộn) để khai báo scroll-padding-top đúng bằng ngần ấy — nếu hardcode 1
  // số cố định, đổi nội dung/kích thước nút trong thanh công cụ sau này sẽ
  // lại lệch mà không ai để ý.
  const toolbarRef = useRef<HTMLDivElement>(null);
  // Thanh cuộn ngang giả ghim đáy khung nhìn — xem syncHorizontalScrollbar.
  const hScrollBarRef = useRef<HTMLDivElement>(null);
  const hScrollSpacerRef = useRef<HTMLDivElement>(null);
  // Chặn vòng lặp vô hạn khi 2 onScroll (containerRef <-> hScrollBarRef) tự
  // đồng bộ scrollLeft qua lại lẫn nhau.
  const isSyncingHScrollRef = useRef(false);
  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  // Ghi nhớ ĐÚNG trích dẫn (không chỉ "đã từng cuộn hay chưa") lần cuối đã
  // định vị tới — cần phân biệt được 2 tình huống dễ nhầm: (a) người dùng
  // bấm 1 trích dẫn KHÁC nhưng CÙNG tài liệu này (component không remount vì
  // documentId không đổi, chỉ đổi hints) -> phải cuộn mượt tới chỗ MỚI, và
  // (b) chỉ đổi zoom trên CÙNG 1 trích dẫn -> chỉ cần định vị lại tức thì,
  // không cuộn animation. null nghĩa là chưa từng định vị lần nào với tài
  // liệu hiện tại (được reset ở effect load bên dưới mỗi khi đổi `data`).
  const lastScrolledHintsKeyRef = useRef<string | null>(null);
  // hints là object mới mỗi lần cha re-render — quy về 1 chuỗi ổn định để so
  // sánh "có phải cùng 1 trích dẫn không", dùng làm dependency thay vì chính
  // object `hints` (sẽ khiến effect chạy lại ở MỌI lần re-render không liên
  // quan nếu dùng thẳng object).
  const hintsKey = `${hints.article ?? ""}|${hints.clause ?? ""}|${hints.point ?? ""}|${hints.q ?? ""}`;
  const [isLoadingDoc, setIsLoadingDoc] = useState(true);
  // Tiến trình quét text để tìm trang chứa trích dẫn (Bước A bên dưới) —
  // null nghĩa là không đang quét. Tài liệu luật thật (vài trăm trang) quét
  // LẦN ĐẦU (chưa có gì trong cache nội bộ của pdf.js — lần mở tài liệu này
  // đầu tiên, hoặc đổi sang tài liệu khác) có thể mất vài giây; không hiện
  // gì trong lúc đó dễ khiến người dùng tưởng bị treo. Đổi trích dẫn khác
  // trong CÙNG tài liệu thì các trang đã quét rồi nên pdf.js trả nhanh, ít
  // khi thấy tiến trình này kịp hiện lên.
  const [scanProgress, setScanProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  // Trang PDF luật thường có khổ giấy in (chữ nhỏ) — mặc định fit-vừa-bề-rộng
  // panel để xem tổng quan không tràn ngang, người đọc tự bấm +/- để phóng to
  // khi cần đọc kỹ (giống mọi trình xem PDF thông thường: fit width + zoom
  // tay), thay vì cố nhồi chữ nhỏ xíu vừa khít 1 panel hẹp.
  const [zoom, setZoom] = useState(1);
  // Zoom THẬT SỰ được vẽ lại bằng canvas — cố tình TÁCH khỏi `zoom` (giá trị
  // hiển thị, đổi ngay khi bấm +/-) và chỉ cập nhật SAU 1 khoảng debounce.
  // Vẽ lại canvas cho mọi trang là việc nặng (có thể mất cả trăm ms với tài
  // liệu nhiều trang) — nếu vẽ lại ngay mỗi lần bấm sẽ vừa giật vừa lãng phí
  // nếu người dùng bấm liên tục nhiều cái +/-. Trong lúc chờ debounce,
  // containerRef chỉ phóng to/nhỏ TẠM bằng CSS transform (xem requestZoom)
  // để cảm giác mượt tức thì kiểu ctrl+lăn chuột, không cần vẽ lại gì cả.
  const [renderZoom, setRenderZoom] = useState(1);
  // Zoom THỰC SỰ đang được vẽ trong DOM hiện tại — dùng để tính tỉ lệ CSS
  // preview (nextZoom / renderedZoomRef.current) mỗi lần bấm +/-.
  const renderedZoomRef = useRef(1);
  const zoomDebounceTimerRef = useRef<number | null>(null);
  // Điểm neo (toạ độ CỤC BỘ, chưa scale, bên trong containerRef) đứng yên
  // trên màn hình trong suốt 1 ĐỢT zoom — chốt 1 LẦN vào cú bấm +/- ĐẦU TIÊN
  // của đợt đó (đúng vị trí trung tâm khung nhìn LÚC ĐÓ), rồi mọi cú bấm tiếp
  // theo trong cùng đợt (trước khi debounce commit) đều dùng lại y nguyên
  // điểm neo này — không tính lại theo trạng thái đã transform dở, vì lúc đó
  // đang đo 1 mục tiêu đang di chuyển. Reset về null ngay khi ảnh thật được
  // vẽ lại xong (1 đợt mới bắt đầu từ đó). Nhờ vậy phóng to/nhỏ luôn "nở ra"
  // từ đúng chỗ đang xem, giống ctrl+lăn chuột của trình duyệt, thay vì luôn
  // nở từ đỉnh tài liệu rồi giật ngược lại chỗ cũ sau khi vẽ xong.
  const zoomAnchorRef = useRef<{ x: number; y: number } | null>(null);
  // Kéo-để-xem bằng chuột khi phóng to tràn ngang — trình duyệt không tự cho
  // click-giữ-kéo để cuộn (chỉ có thanh cuộn mảnh, dễ bị bỏ sót). Chỉ bắt sự
  // kiện chuột (pointerType === "mouse"), CHỪA nguyên cảm ứng chạm để vuốt
  // ngang/dọc hoạt động tự nhiên như mặc định của trình duyệt (điện thoại).
  const dragStateRef = useRef<{
    x: number;
    y: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") return;
    const container = containerRef.current;
    if (!container) return;

    const scroller = findScrollableAncestor(container);
    dragStateRef.current = {
      x: event.clientX,
      y: event.clientY,
      scrollLeft: container.scrollLeft,
      scrollTop: scroller?.scrollTop ?? 0,
    };
    container.setPointerCapture(event.pointerId);
    container.style.cursor = "grabbing";
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const dragState = dragStateRef.current;
    const container = containerRef.current;
    if (!dragState || !container) return;

    const scroller = findScrollableAncestor(container);
    container.scrollLeft = dragState.scrollLeft - (event.clientX - dragState.x);
    if (scroller) {
      scroller.scrollTop = dragState.scrollTop - (event.clientY - dragState.y);
    }
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    dragStateRef.current = null;
    const container = containerRef.current;
    if (!container) return;
    container.style.cursor = "";
    if (container.hasPointerCapture(event.pointerId)) {
      container.releasePointerCapture(event.pointerId);
    }
  };

  // Bấm +/- chỉ đổi CẢM GIÁC ngay lập tức bằng CSS transform (mượt, tức
  // thì, giống ctrl+lăn chuột của trình duyệt) — việc vẽ lại canvas thật ở
  // độ phân giải mới (nặng, có thể mất chút thời gian với tài liệu nhiều
  // trang) được debounce, chỉ chạy 1 lần SAU khi người dùng ngừng bấm
  // ~300ms. Trong lúc chờ, containerRef vẫn hiển thị NGUYÊN nội dung cũ (chỉ
  // phóng to/nhỏ bằng transform) nên không có khoảng trắng hay giật hình.
  const requestZoom = (nextZoom: number) => {
    setZoom(nextZoom);

    const container = containerRef.current;
    if (container) {
      // Chốt điểm neo 1 LẦN cho cả đợt zoom này (xem ghi chú zoomAnchorRef) —
      // quy về toạ độ cục bộ (chưa scale) bên trong containerRef. Trục dọc
      // CỐ TÌNH neo đúng ĐỈNH khung nhìn (không phải trung tâm) — khớp với
      // đúng điểm mà captureScrollAnchor/restoreScrollAnchor bên dưới dùng
      // để giữ vị trí sau khi vẽ lại thật (chúng luôn neo theo "đỉnh khung
      // cuộn"). Neo lệch điểm (vd theo trung tâm) sẽ khiến preview lúc đang
      // chờ debounce và kết quả cuối sau khi vẽ thật lệch nhau, tạo đúng cảm
      // giác "giật ngược" đang gặp.
      if (!zoomAnchorRef.current) {
        const scroller = findScrollableAncestor(container);
        const containerRect = container.getBoundingClientRect();
        // Trục ngang CŨNG neo theo ĐÚNG mép trái khung nhìn hiện tại (không
        // phải trung tâm) — cùng lý do với trục dọc: containerRef.scrollLeft
        // KHÔNG hề được chỉnh lại sau khi vẽ thật (không có cơ chế nào tương
        // đương restoreScrollAnchor cho trục ngang), nên vị trí "nghỉ" thật
        // sự sau khi vẽ xong luôn là y nguyên mép trái đang xem lúc bấm zoom.
        // Neo preview theo trung tâm (khác điểm nghỉ thật) từng khiến ảnh
        // xem trước có vẻ "nở ra từ giữa" rồi bị giật dạt về sát trái ngay
        // khi ảnh thật thế chỗ.
        const anchorX = container.scrollLeft;
        const anchorY = scroller
          ? scroller.getBoundingClientRect().top - containerRect.top
          : 0;
        zoomAnchorRef.current = { x: anchorX, y: anchorY };
      }

      const { x, y } = zoomAnchorRef.current;
      const previewScale = nextZoom / renderedZoomRef.current;
      container.style.transformOrigin = `${x}px ${y}px`;
      container.style.transform =
        previewScale === 1 ? "" : `scale(${previewScale})`;
    }

    if (zoomDebounceTimerRef.current !== null) {
      window.clearTimeout(zoomDebounceTimerRef.current);
    }
    zoomDebounceTimerRef.current = window.setTimeout(() => {
      zoomDebounceTimerRef.current = null;
      setRenderZoom(nextZoom);
    }, 300);
  };

  // Đồng bộ scrollLeft 2 chiều giữa tài liệu thật (containerRef, có thể cuộn
  // bằng vuốt/kéo/trackpad) và thanh cuộn ngang giả ghim đáy khung nhìn —
  // dùng cờ isSyncingHScrollRef để không bị 2 bên tự bắn "scroll" qua lại
  // nhau vô tận.
  const handleContainerScroll = () => {
    if (isSyncingHScrollRef.current) return;
    const container = containerRef.current;
    const bar = hScrollBarRef.current;
    if (!container || !bar) return;
    isSyncingHScrollRef.current = true;
    bar.scrollLeft = container.scrollLeft;
    isSyncingHScrollRef.current = false;
  };

  const handleHScrollBarScroll = () => {
    if (isSyncingHScrollRef.current) return;
    const container = containerRef.current;
    const bar = hScrollBarRef.current;
    if (!container || !bar) return;
    isSyncingHScrollRef.current = true;
    container.scrollLeft = bar.scrollLeft;
    isSyncingHScrollRef.current = false;
  };

  // Vẽ lại canvas theo ĐÚNG bề rộng khung nhìn hiện tại — cần thiết vì panel
  // xem nguồn giờ kéo được để đổi bề rộng (xem chat-interface.tsx), nhưng
  // effect Bước 2 bên dưới chỉ đọc container.clientWidth 1 LẦN mỗi khi TỰ nó
  // vẽ lại (đổi zoom/trích dẫn) — không có gì báo cho nó biết CHA vừa đổi
  // kích thước. Thiếu ResizeObserver này, kéo rộng panel để lại khoảng trắng
  // cho tới khi người dùng lỡ bấm +/- (vô tình trigger vẽ lại) mới fit đúng
  // khổ mới. Debounce 200ms giống hệt zoom (requestZoom) — kéo panel bắn
  // resize event liên tục, không thể vẽ lại toàn bộ trang mỗi lần 1 pixel.
  const lastObservedWidthRef = useRef(0);
  const [widthRenderTrigger, setWidthRenderTrigger] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let debounceTimer: number | null = null;

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (!width) return;

      // Lần đo đầu tiên (mount, hoặc mở lại panel) chỉ để ghi nhận mốc —
      // effect vẽ chính đã tự fit đúng bề rộng lúc đó rồi, không cần vẽ lại
      // ngay lập tức nữa.
      if (lastObservedWidthRef.current === 0) {
        lastObservedWidthRef.current = width;
        return;
      }

      if (Math.abs(width - lastObservedWidthRef.current) < 1) return;

      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        lastObservedWidthRef.current = width;
        setWidthRenderTrigger((v) => v + 1);
      }, 200);
    });

    observer.observe(container);

    return () => {
      observer.disconnect();
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
    };
  }, []);

  // Bước 1: load + parse file PDF — chỉ chạy lại khi đổi sang file khác,
  // KHÔNG chạy lại khi người dùng bấm zoom (parse lại nguyên file rất tốn,
  // trong khi chỉ cần vẽ lại canvas ở scale mới).
  useEffect(() => {
    let cancelled = false;
    pdfRef.current = null;
    setIsLoadingDoc(true);
    lastScrolledHintsKeyRef.current = null;
    renderedZoomRef.current = 1;
    zoomAnchorRef.current = null;
    if (zoomDebounceTimerRef.current !== null) {
      window.clearTimeout(zoomDebounceTimerRef.current);
      zoomDebounceTimerRef.current = null;
    }
    if (containerRef.current) {
      containerRef.current.style.transform = "";
    }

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

        pdfRef.current = pdf;
        setZoom(1);
        setRenderZoom(1);
        setIsLoadingDoc(false);
      } catch (err) {
        if (!cancelled) {
          console.error(err);
          onError("Không thể hiển thị tài liệu PDF.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // Bước 2: vẽ lại toàn bộ trang ở đúng zoom hiện tại — chạy lại khi pdf vừa
  // load xong, khi đổi zoom, HOẶC khi đổi sang 1 TRÍCH DẪN KHÁC (hintsKey)
  // dù vẫn đang cùng tài liệu này (component không remount trong trường hợp
  // đó, xem ghi chú lastScrolledHintsKeyRef ở trên).
  useEffect(() => {
    if (isLoadingDoc || !pdfRef.current) return;
    const pdf = pdfRef.current;
    const container = containerRef.current;
    if (!container) return;

    // Tắt CSS scroll anchoring (mặc định BẬT trên mọi khung overflow:auto ở
    // Chrome/Firefox/Edge) trên chính khung cuộn cha — trình duyệt có cơ chế
    // RIÊNG, TỰ ĐỘNG dịch scrollTop mỗi khi layout bên trong đổi, để "cảm
    // giác" giữ nguyên vị trí đang xem. Cơ chế này chọn "điểm neo" theo
    // heuristic riêng của nó, có thể tranh chấp với animateScrollTo/
    // restoreScrollAnchor mà code tự làm ngay bên dưới (2 bên cùng chỉnh
    // scrollTop trong cùng 1 lần vẽ) — tắt hẳn ở đây để chỉ còn 1 nguồn duy
    // nhất quyết định vị trí cuộn. Phải tắt trên ĐÚNG phần tử đang
    // overflow:auto/scroll (không phải containerRef, vốn chỉ là nội dung bên
    // trong) mới vô hiệu hoá được toàn bộ cơ chế cho khung cuộn đó.
    const scrollerToDisableAnchoring = findScrollableAncestor(container);
    if (scrollerToDisableAnchoring) {
      scrollerToDisableAnchoring.style.overflowAnchor = "none";
    }

    let cancelled = false;

    (async () => {
      try {
        const pdfjsLib = await import("pdfjs-dist");

        // Chỉ khi ĐỔI ZOOM trên CÙNG 1 trích dẫn mới cần ghi nhớ đang xem
        // trang/vị trí nào để cuộn tức thì về lại y chỗ cũ (không cần
        // animation, chỉ cần không bị nhảy lung tung). Trích dẫn MỚI (kể cả
        // lần đầu mở) luôn ưu tiên cuộn MƯỢT tới đúng đoạn trích thay vì
        // giữ vị trí cũ — xem quyết định isNewCitation bên dưới.
        const isFirstRenderEver = lastScrolledHintsKeyRef.current === null;
        const isNewCitation = lastScrolledHintsKeyRef.current !== hintsKey;
        const priorAnchor = isFirstRenderEver
          ? null
          : captureScrollAnchor(container);

        // Vẽ dư độ phân giải hơn devicePixelRatio 1 chút để pinch-zoom/
        // browser-zoom (ngoài phạm vi nút +/- của mình) đỡ mờ ngay lập tức.
        const outputScale = (window.devicePixelRatio || 1) * 1.5;
        const availableWidth = container.clientWidth || 0;

        // Bước A: quét nhanh CHỈ lấy text (getTextContent, không vẽ canvas)
        // để biết đoạn trích nằm ở TRANG NÀO trước — rẻ hơn page.render()
        // rất nhiều lần. Nhờ vậy không phải vẽ xong toàn bộ tài liệu (có thể
        // vài chục trang) mới biết đường cuộn tới đâu, vốn là nguyên nhân
        // khiến việc mở 1 trích dẫn ở cuối tài liệu dài cảm giác chậm/giật.
        //
        // Quét THEO LÔ song song (không phải tuần tự từng trang 1) — tuần tự
        // nghĩa là cả trăm lượt round-trip qua worker của pdf.js nối đuôi
        // nhau, với tài liệu luật thật (vài trăm trang, text dày) đủ chậm để
        // panel trống trơn cả lúc lâu, CẢM GIÁC như đứng hình dù thực ra vẫn
        // đang chạy. Giới hạn theo lô (không Promise.all cả tài liệu 1 lượt)
        // để không dồn toàn bộ request lên worker cùng lúc. pageTexts tách
        // riêng khỏi fullText vì thứ tự HOÀN THÀNH của các trang trong 1 lô
        // không đảm bảo đúng thứ tự trang — phải gom xong hết rồi mới nối
        // theo ĐÚNG thứ tự ở dưới, nếu không pageStartOffsets sẽ sai.
        const pageCount = pdf.numPages;
        const pages: PDFPageProxy[] = new Array(pageCount);
        const pageTexts: string[] = new Array(pageCount);
        const SCAN_BATCH_SIZE = 8;

        setScanProgress({ done: 0, total: pageCount });
        for (
          let batchStart = 0;
          batchStart < pageCount;
          batchStart += SCAN_BATCH_SIZE
        ) {
          if (cancelled) return;
          const batchEnd = Math.min(batchStart + SCAN_BATCH_SIZE, pageCount);
          await Promise.all(
            Array.from({ length: batchEnd - batchStart }, async (_, offset) => {
              const pageNumber = batchStart + offset + 1;
              const page = await pdf.getPage(pageNumber);
              pages[pageNumber - 1] = page;
              const textContent = await page.getTextContent();
              // pdf.js đánh dấu ranh giới cuối dòng bằng cờ `hasEOL` trên
              // item (thường kèm str RỖNG), KHÔNG bằng ký tự space/newline
              // thật trong str — nối thẳng item.str với nhau (không xét cờ
              // này) làm dính liền 2 dòng liên tiếp thành 1 từ (vd "Điều
              // 1của Nghị quyết", "Hình sựBộ luật Hình sự..."), khiến các
              // pattern tìm kiếm đòi hỏi khoảng trắng (\s+, xem
              // toFlexiblePattern bên citation-match.ts) khớp trật ngay tại
              // đúng ranh giới dòng.
              // .normalize("NFC") — font nhúng trong PDF có thể mã hoá 1 số
              // chữ có dấu tiếng Việt dưới dạng TỔ HỢP (chữ cái gốc + dấu
              // riêng, vd "â" + dấu sắc rời) thay vì 1 code point dựng sẵn
              // ("ấ"), tuỳ font/glyph — trong khi citation.content từ AI
              // service luôn ở dạng dựng sẵn (NFC). Cùng 1 chữ nhìn giống hệt
              // nhau nhưng so sánh chuỗi ký tự lệch hoàn toàn nếu không quy
              // về cùng 1 dạng chuẩn hoá trước khi so khớp. Chuẩn hoá NGAY
              // sau khi ghép xong 1 trang (không phải ghép hết mọi trang rồi
              // mới chuẩn hoá 1 lần) để độ dài mỗi trang khớp đúng với
              // `pageStartOffsets` tính bên dưới.
              pageTexts[pageNumber - 1] = textContent.items
                .map((item) =>
                  "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "",
                )
                .join("")
                .normalize("NFC");
            }),
          );
          if (cancelled) return;
          setScanProgress({ done: batchEnd, total: pageCount });
        }
        setScanProgress(null);

        const pageStartOffsets: number[] = [];
        let fullText = "";
        for (let i = 0; i < pageCount; i += 1) {
          pageStartOffsets.push(fullText.length);
          fullText += pageTexts[i];
        }

        const quickMatch = hasCitationHints(hints)
          ? findCitationMatch({ text: fullText, segments: [] }, hints)
          : null;

        let targetPageIndex = pages.length - 1;
        if (quickMatch) {
          targetPageIndex = 0;
          for (let i = pageStartOffsets.length - 1; i >= 0; i -= 1) {
            if (pageStartOffsets[i] <= quickMatch.start) {
              targetPageIndex = i;
              break;
            }
          }
        }
        // Các trang cần vẽ ƯU TIÊN (Bước B) — CHỈ đúng những trang thật sự
        // cần để hiện được điều gì đó có ý nghĩa ngay: trang chứa đoạn trích
        // (targetPageIndex), VÀ trang đang neo (priorAnchor, khi đổi zoom mà
        // trước đó người dùng đã cuộn đi chỗ khác) NẾU khác trang trên —
        // KHÔNG còn vẽ tuần tự từ trang 1 tới đây nữa (từng khiến mở/zoom 1
        // trích dẫn ở giữa/cuối tài liệu dài phải đợi vẽ xong CẢ ĐỐNG trang
        // không liên quan phía trước mới hiện được gì, đứng hình/giật hẳn).
        // Trang KHÁC (trước và sau các trang ưu tiên) được vẽ dần ở Bước C.
        const priorityPageIndexes = [targetPageIndex];
        if (priorAnchor) {
          const anchorPageIndex = Math.min(
            priorAnchor.pageNumber - 1,
            pages.length - 1,
          );
          if (anchorPageIndex !== targetPageIndex) {
            priorityPageIndexes.push(anchorPageIndex);
          }
        }

        // Kích thước 1 trang (khớp fit-width + renderZoom hiện tại) — chỉ đo
        // viewport, KHÔNG vẽ canvas, nên rẻ và đồng bộ.
        const computeViewport = (page: PDFPageProxy) => {
          const unscaledWidth = page.getViewport({ scale: 1 }).width;
          const fitScale =
            availableWidth > 0 ? availableWidth / unscaledWidth : 1;
          return page.getViewport({ scale: fitScale * renderZoom });
        };

        // Tạo 1 pageWrapper RỖNG nhưng ĐÃ ĐÚNG kích thước cuối cùng — mấu
        // chốt để loại bỏ hẳn lớp bug "cuộn bị đẩy/giật khi vẽ nền": vẽ canvas
        // thật vào bên trong 1 wrapper sẵn kích thước (paintPage bên dưới)
        // không hề đổi width/height của nó, nên không làm BẤT KỲ trang nào
        // khác xê dịch — không còn cần đo/bù scrollTop khi vẽ nền nữa, dù
        // trang đó nằm trước hay sau vị trí người dùng đang xem, hay người
        // dùng có tự cuộn đi chỗ khác giữa chừng hay không.
        const buildPlaceholder = (pageNumber: number, page: PDFPageProxy) => {
          const viewport = computeViewport(page);
          const wrapper = document.createElement("div");
          wrapper.dataset.pageNumber = String(pageNumber);
          wrapper.style.position = "relative";
          wrapper.style.width = `${Math.floor(viewport.width)}px`;
          wrapper.style.height = `${Math.floor(viewport.height)}px`;
          wrapper.style.margin = "0 auto 16px";
          wrapper.style.boxShadow = "0 1px 4px rgba(0,0,0,0.15)";
          return wrapper;
        };

        // Vẽ canvas + text layer thật vào ĐÚNG placeholder đã có sẵn (không
        // đổi width/height của nó — xem buildPlaceholder).
        const paintPage = async (page: PDFPageProxy, pageNumber: number) => {
          const wrapper = container.querySelector<HTMLElement>(
            `[data-page-number="${pageNumber}"]`,
          );
          if (!wrapper) return;

          const viewport = computeViewport(page);

          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width * outputScale);
          canvas.height = Math.floor(viewport.height * outputScale);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          canvas.style.display = "block";

          const ctx = canvas.getContext("2d");
          if (!ctx) return;
          const transform =
            outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;
          await page.render({ canvasContext: ctx, viewport, transform }).promise;

          const textLayer = document.createElement("div");
          textLayer.style.position = "absolute";
          textLayer.style.inset = "0";
          textLayer.style.overflow = "hidden";
          textLayer.style.lineHeight = "1";
          textLayer.style.pointerEvents = "none";

          const textContent = await page.getTextContent();
          for (const item of textContent.items) {
            if (!("str" in item)) continue;

            if (item.str) {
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
              // .normalize("NFC") — xem ghi chú tương tự ở bước quét nhanh
              // fullText phía trên: cùng 1 chữ có dấu có thể tới từ font dưới
              // dạng tổ hợp, phải quy về cùng dạng với content citation
              // trước khi flattenTextNodes nối các text node này lại để so
              // khớp/highlight.
              span.textContent = item.str.normalize("NFC");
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

            // pdf.js đánh dấu ranh giới cuối dòng bằng cờ `hasEOL` (thường
            // kèm str RỖNG, bị bỏ qua ở nhánh trên) — không chèn gì cho ranh
            // giới này thì lớp text vô hình dùng để tìm kiếm/highlight
            // (flattenTextNodes bên citation-match.ts, nối các text node
            // KHÔNG có ký tự phân cách) sẽ dính liền 2 dòng thành 1 từ, y hệt
            // bug đã sửa ở bước quét nhanh fullText phía trên. `position:
            // absolute` không toạ độ để không ảnh hưởng layout — bản thân "\n"
            // không phải glyph hiển thị nên không cần set color/kích thước.
            if (item.hasEOL) {
              const eolMarker = document.createElement("span");
              eolMarker.textContent = "\n";
              eolMarker.style.position = "absolute";
              textLayer.appendChild(eolMarker);
            }
          }

          wrapper.replaceChildren(canvas, textLayer);
        };

        if (cancelled) return;

        // Bước B: tạo placeholder cho TOÀN BỘ trang (rẻ, đồng bộ, không vẽ
        // canvas) rồi hoán đổi 1 LẦN DUY NHẤT — tổng chiều cao thật của tài
        // liệu ĐÃ ĐÚNG NGAY TỪ ĐÂY, trước khi vẽ bất kỳ canvas nào. Đây là
        // điểm khác biệt cốt lõi so với cách cũ (chỉ vẽ trước 1-2 trang ưu
        // tiên rồi chèn dần các trang còn lại ở nền, phải dò/bù scrollTop mỗi
        // lần chèn — dễ vỡ khi người dùng tự cuộn trong lúc đó, không bao
        // giờ ổn định thật sự). Giờ vẽ canvas vào placeholder có sẵn kích
        // thước không làm bất kỳ trang nào xê dịch nữa nên phần cuộn tới
        // đúng đoạn trích bên dưới không còn phụ thuộc thứ tự/tốc độ vẽ nền.
        const placeholders = pages.map((page, i) => buildPlaceholder(i + 1, page));
        if (cancelled) return;

        container.style.transition = "none";
        container.innerHTML = "";
        for (const wrapper of placeholders) {
          container.appendChild(wrapper);
        }
        container.style.transform = "";
        renderedZoomRef.current = renderZoom;
        zoomAnchorRef.current = null;
        void container.offsetHeight;
        container.style.transition = "";

        if (hScrollBarRef.current && hScrollSpacerRef.current) {
          syncHorizontalScrollbar(container, hScrollBarRef.current, hScrollSpacerRef.current);
        }

        // Đổi zoom trên CÙNG 1 trích dẫn: khôi phục lại ĐÚNG vị trí đang xem
        // ngay sau cú hoán đổi — chỉ cần làm 1 LẦN ở đây (không phải lặp lại
        // mỗi lần vẽ thêm 1 trang như trước) vì từ đây trở đi không trang
        // nào còn đổi kích thước nữa.
        if (!isNewCitation && priorAnchor) {
          restoreScrollAnchor(container, priorAnchor);
        }

        // Vẽ NGAY nội dung thật cho (các) trang ƯU TIÊN — trang chứa đoạn
        // trích, và trang đang neo (nếu đổi zoom mà trước đó đã cuộn đi chỗ
        // khác) — để có nội dung/tô sáng/cuộn tới ngay, không phải đợi vẽ
        // xong toàn bộ tài liệu trước.
        for (const pageIndex of priorityPageIndexes) {
          if (cancelled) return;
          await paintPage(pages[pageIndex], pageIndex + 1);
        }
        if (cancelled) return;

        // Luôn tô sáng đoạn trích nếu có (dù đây là trích dẫn mới hay chỉ
        // đổi zoom) — nhưng CHỈ CUỘN tới đúng đoạn trích (ghim lên gần đỉnh,
        // có thể kéo lệch cả vị trí ngang do dùng scrollIntoView) khi đây
        // THẬT SỰ là 1 trích dẫn MỚI (kể cả lần đầu mở). Đổi zoom trên CÙNG
        // 1 trích dẫn đã xem thì LUÔN giữ nguyên vị trí đang xem
        // (priorAnchor) — người dùng có thể đã cuộn đi nơi khác để đọc thêm
        // ngữ cảnh trước khi bấm +/-, phóng to/nhỏ không nên tự kéo họ về
        // lại đúng đoạn trích ban đầu (từng gây đúng cảm giác "giật lên đỉnh
        // + lệch ngang" mỗi lần đổi zoom).
        let mark: Element | null = null;
        if (!cancelled && quickMatch) {
          const flattened = flattenTextNodes(container);
          const domMatch = findCitationMatch(flattened, hints);
          if (domMatch) {
            highlightAndScroll(flattened, domMatch, { scroll: false });
            mark = container.querySelector("mark");
          }
        }

        let pendingScrollAnimation: Promise<void> | null = null;
        if (isNewCitation) {
          const scroller = mark ? findScrollableAncestor(container) : null;
          if (mark && scroller) {
            // Không còn cần "ensureScrollRoom" nữa — toàn bộ placeholder (kể
            // cả các trang chưa vẽ canvas) đã có mặt từ Bước B nên tổng
            // chiều cao đã đúng NGAY TỪ ĐẦU, luôn đủ chỗ để cuộn đoạn trích
            // lên đỉnh dù nó rơi vào trang nào. Chừa đệm bằng đúng chiều cao
            // thanh công cụ zoom sticky (+16px) để đoạn trích không bị nó
            // che mất.
            const topPadding = (toolbarRef.current?.offsetHeight ?? 0) + 16;
            const targetTop = computeTopAlignedScrollTop(scroller, mark, topPadding);
            pendingScrollAnimation = animateScrollTo(
              scroller,
              targetTop,
              () => cancelled,
            );
          } else if (priorAnchor) {
            restoreScrollAnchor(container, priorAnchor);
          }
        } else if (priorAnchor) {
          restoreScrollAnchor(container, priorAnchor);
        }
        lastScrolledHintsKeyRef.current = hintsKey;

        // Đợi hiệu ứng cuộn mượt (nếu có) chạy XONG THẬT SỰ rồi mới đụng lại
        // main thread để vẽ tiếp — vẽ canvas ngay trong lúc animation đang
        // chạy dễ làm khựng/nhảy khung hình, nhìn như bị "giật" thay vì lăn
        // mượt xuống đúng chỗ.
        if (pendingScrollAnimation) {
          await pendingScrollAnimation;
          if (cancelled) return;
        }

        // Bước C: vẽ canvas thật cho MỌI trang còn lại ở NỀN — dùng
        // requestIdleCallback thay vì vẽ liền tù tì, để không giành khung
        // hình với thao tác cuộn/tương tác của người dùng. Khác về CĂN BẢN
        // so với trước: placeholder của MỌI trang (kể cả các trang còn lại
        // này) đã có mặt và đúng kích thước từ Bước B rồi — vẽ canvas vào
        // bên trong 1 placeholder có sẵn KHÔNG đổi kích thước của nó, nên
        // không làm bất kỳ trang nào khác xê dịch. Không còn cần đo/bù
        // scrollTop ở đây nữa (khỏi phải theo dõi "trang mốc" gì cả) — dù
        // người dùng đứng yên ở đúng đoạn trích hay tự cuộn đi đọc tiếp, vị
        // trí của họ không bao giờ bị phần vẽ nền này làm xê dịch.
        const backgroundScroller = findScrollableAncestor(container);
        const remainingPageIndexes = new Set<number>();
        for (let i = 0; i < pages.length; i += 1) {
          if (!priorityPageIndexes.includes(i)) remainingPageIndexes.add(i);
        }

        while (remainingPageIndexes.size > 0) {
          if (cancelled) return;
          await yieldToIdle();
          if (cancelled) return;

          // Ưu tiên vẽ trang GẦN vị trí đang xem nhất trước — chỉ để nội
          // dung hiện ra gần chỗ đang đọc sớm hơn, KHÔNG ảnh hưởng gì tới độ
          // chính xác của vị trí cuộn (không còn phụ thuộc thứ tự vẽ nữa).
          const currentPageNumber =
            (backgroundScroller
              ? captureScrollAnchor(container)?.pageNumber
              : null) ?? targetPageIndex + 1;

          let nextIndex = -1;
          let nextDistance = Infinity;
          for (const idx of remainingPageIndexes) {
            const distance = Math.abs(idx + 1 - currentPageNumber);
            if (distance < nextDistance) {
              nextDistance = distance;
              nextIndex = idx;
            }
          }
          if (nextIndex === -1) break;
          remainingPageIndexes.delete(nextIndex);

          await paintPage(pages[nextIndex], nextIndex + 1);
          if (cancelled) return;
        }
        if (hScrollBarRef.current && hScrollSpacerRef.current) {
          syncHorizontalScrollbar(container, hScrollBarRef.current, hScrollSpacerRef.current);
        }
      } catch (err) {
        // Lỡ văng lỗi giữa chừng thì vẫn phải trả containerRef về trạng thái
        // bình thường — không thôi panel kẹt phóng to/nhỏ hoặc kẹt
        // "transition: none" (lỡ văng ngay giữa đoạn tắt/bật tạm ở trên)
        // vĩnh viễn.
        container.style.transition = "";
        container.style.transform = "";
        zoomAnchorRef.current = null;
        setScanProgress(null);
        if (!cancelled) {
          console.error(err);
          onError("Không thể hiển thị tài liệu PDF.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoadingDoc, renderZoom, hintsKey, widthRenderTrigger]);

  useEffect(() => {
    return () => {
      if (containerRef.current) containerRef.current.innerHTML = "";
      if (zoomDebounceTimerRef.current !== null) {
        window.clearTimeout(zoomDebounceTimerRef.current);
      }
    };
  }, []);

  return (
    <div>
      <div
        ref={toolbarRef}
        // rounded-b-md (KHÔNG bo góc trên) — thanh này sticky top-0, nằm sát
        // khít đỉnh khung cuộn. Bo tròn 2 góc trên (rounded-md cũ) để hở 2 lát
        // tam giác nhỏ ở góc, lộ nội dung trang PDF (nền trắng) phía sau ra
        // ngoài rìa bo tròn — ở dark mode tương phản trắng/nền tối rất rõ,
        // trông như lỗi. Chỉ bo 2 góc dưới, giáp mép trên với đỉnh khung nên
        // không cần bo.
        className="sticky top-0 z-10 mb-2 flex items-center justify-end gap-1 rounded-b-md bg-background/95 py-1 backdrop-blur-sm"
      >
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          disabled={isLoadingDoc || zoom <= MIN_ZOOM}
          onClick={() => requestZoom(Math.max(zoom / ZOOM_STEP, MIN_ZOOM))}
        >
          <Minus />
        </Button>
        <span className="min-w-10 text-center text-xs text-muted-foreground">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          disabled={isLoadingDoc || zoom >= MAX_ZOOM}
          onClick={() => requestZoom(Math.min(zoom * ZOOM_STEP, MAX_ZOOM))}
        >
          <Plus />
        </Button>
      </div>

      {isLoadingDoc && (
        <div className="py-12 text-center text-sm text-muted-foreground">
          Đang tải tài liệu...
        </div>
      )}
      {!isLoadingDoc && scanProgress && (
        <div className="py-12 text-center text-sm text-muted-foreground">
          Đang tìm vị trí trích dẫn... ({scanProgress.done}/{scanProgress.total}{" "}
          trang)
        </div>
      )}
      <div
        ref={containerRef}
        // Ẩn thanh cuộn ngang NGUYÊN BẢN của chính div này — nó nằm ở đáy
        // TOÀN BỘ tài liệu (div này cao bằng tổng mọi trang cộng lại), tức
        // hàng chục ngàn px bên dưới khung nhìn hiện tại nếu đang xem giữa
        // tài liệu, coi như không ai bấm tới được. Thanh cuộn ngang THẬT sự
        // hữu dụng là thanh giả ghim đáy khung nhìn bên dưới (hScrollBarRef).
        // transition-transform: cho hiệu ứng phóng to/nhỏ TẠM thời (CSS
        // transform, xem requestZoom) chạy mượt — không set qua style.transition
        // bằng tay ở effect nữa, chỉ còn 1 nguồn duy nhất khai báo transition
        // là className này.
        className="cursor-grab overflow-x-auto select-none scrollbar-none transition-transform duration-200 ease-out [&::-webkit-scrollbar]:hidden"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onScroll={handleContainerScroll}
      />

      {/* Thanh cuộn ngang giả, ghim ĐÁY KHUNG NHÌN (sticky bottom-0, đối xứng
          với thanh zoom sticky top-0 phía trên) — chiều rộng "ảo" (spacer)
          luôn khớp scrollWidth thật của containerRef, chỉ hiện (height > 0)
          khi tài liệu thật sự tràn ngang (xem syncHorizontalScrollbar). Nhờ
          vậy dù đang xem trang nào giữa tài liệu dài, phóng to lên vẫn luôn
          có 1 thanh cuộn ngang trong tầm tay ngay dưới khung nhìn, không cần
          cuộn xuống tận cuối tài liệu hay chỉ trông chờ vào vuốt/kéo. */}
      <div
        ref={hScrollBarRef}
        className="sticky bottom-0 z-10 overflow-x-auto overflow-y-hidden bg-background/95 backdrop-blur-sm transition-[height] duration-150 scrollbar-thin [scrollbar-color:var(--border)_transparent] [&::-webkit-scrollbar]:h-2.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border [&::-webkit-scrollbar-thumb:hover]:bg-muted-foreground/50 [&::-webkit-scrollbar-track]:bg-transparent"
        style={{ height: 0 }}
        onScroll={handleHScrollBarScroll}
      >
        <div ref={hScrollSpacerRef} className="h-px" />
      </div>
    </div>
  );
}
