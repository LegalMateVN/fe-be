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

// Đặt đoạn trích lên GẦN ĐỈNH khung nhìn (chừa 1 khoảng đệm bằng chiều cao
// thanh công cụ zoom sticky) thay vì canh giữa — canh giữa khi phóng to
// nhiều dễ khiến đoạn trích bị đẩy khuất khỏi khung nhìn (nội dung phía trên
// nó chiếm hết nửa trên màn hình), còn canh gần đỉnh thì luôn thấy ngay đoạn
// trích và còn dư chỗ đọc tiếp bên dưới dù zoom cỡ nào.
function applyScrollPaddingForToolbar(
  scroller: HTMLElement,
  toolbar: HTMLElement | null,
): void {
  const toolbarHeight = toolbar?.offsetHeight ?? 0;
  scroller.style.scrollPaddingTop = `${toolbarHeight + 16}px`;
}

// Đảm bảo LUÔN có đủ khoảng trống bên dưới để cuộn đoạn trích lên hẳn đỉnh —
// ngay sau bước A (dò trang), ta mới vẽ tới ĐÚNG trang chứa đoạn trích, các
// trang sau còn chưa vẽ, nên tổng chiều cao nội dung có thể chưa vượt quá
// chiều cao khung nhìn (nhất là khi đoạn trích rơi vào vài trang đầu) —
// không có gì để cuộn thì đoạn trích đành nằm nguyên chỗ nó rơi vào trên
// trang (bug đã gặp: đoạn trích kẹt giữa màn hình dù đã "cuộn"). Đệm tạm 1
// khoảng bằng đúng chiều cao khung nhìn vào dưới containerRef (chỉ là
// padding, không phải node con nên không ảnh hưởng thứ tự chèn trang ở bước
// C) để LUÔN chắc chắn có chỗ cuộn, rồi dọn lại khi bước C vẽ xong toàn bộ
// tài liệu (xem removeScrollRoom).
function ensureScrollRoom(scroller: HTMLElement, container: HTMLElement): void {
  container.style.paddingBottom = `${scroller.clientHeight}px`;
}

function removeScrollRoom(container: HTMLElement): void {
  container.style.paddingBottom = "";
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

// Đo vị trí "đỉnh" bằng CHÍNH trình duyệt (scrollIntoView với behavior mặc
// định "auto" tức nhảy ngay, chỉ dùng để LẤY SỐ, không phải để cuộn thật) —
// nhờ ensureScrollRoom/applyScrollPaddingForToolbar gọi trước nên luôn có đủ
// chỗ để phép đo này ra đúng số, không như lần trước đo giữa lúc chưa vẽ đủ
// nội dung nên có lúc lấy nhầm về đúng vị trí hiện tại (tưởng đã cuộn nhưng
// thật ra không đổi gì).
function measureTopAlignedScrollTop(
  scroller: HTMLElement,
  target: Element,
): number {
  const originalScrollTop = scroller.scrollTop;
  const originalScrollBehavior = scroller.style.scrollBehavior;

  scroller.style.scrollBehavior = "auto";
  target.scrollIntoView({ block: "start", inline: "nearest" });
  const measuredTop = scroller.scrollTop;

  scroller.scrollTop = originalScrollTop;
  scroller.style.scrollBehavior = originalScrollBehavior;

  return measuredTop;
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
function animateScrollTo(
  scroller: HTMLElement,
  targetTop: number,
  duration = 700,
): Promise<void> {
  return new Promise((resolve) => {
    const startTop = scroller.scrollTop;
    const delta = targetTop - startTop;
    if (Math.abs(delta) < 1) {
      resolve();
      return;
    }
    const startTime = performance.now();

    const step = (now: number) => {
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

        // CỐ TÌNH CHƯA xoá nội dung cũ ở đây (khác trước) — nếu đây là 1 lần
        // ĐỔI ZOOM, containerRef đang hiển thị nội dung cũ được requestZoom
        // phóng to/nhỏ tạm bằng CSS transform, nhìn mượt. Bước A ngay dưới
        // (quét text toàn tài liệu) có thể mất một lúc với tài liệu nhiều
        // trang — xoá sớm ở đây sẽ để lộ 1 khoảng trắng suốt thời gian đó.
        // Việc xoá thật + trả containerRef về đúng scale được dời xuống SAU
        // Bước B — cụ thể là vẽ xong HẲN (các) trang mới rồi mới xoá+chèn
        // trong CÙNG 1 nhịp đồng bộ (xem đoạn "HOÁN ĐỔI nguyên khối" bên
        // dưới), để không có lấy 1 khung hình trắng nào giữa lúc xoá cũ và
        // có nội dung mới.

        // Vẽ dư độ phân giải hơn devicePixelRatio 1 chút để pinch-zoom/
        // browser-zoom (ngoài phạm vi nút +/- của mình) đỡ mờ ngay lập tức.
        const outputScale = (window.devicePixelRatio || 1) * 1.5;
        const availableWidth = container.clientWidth || 0;

        // Bước A: quét nhanh CHỈ lấy text (getTextContent, không vẽ canvas)
        // để biết đoạn trích nằm ở TRANG NÀO trước — rẻ hơn page.render()
        // rất nhiều lần. Nhờ vậy không phải vẽ xong toàn bộ tài liệu (có thể
        // vài chục trang) mới biết đường cuộn tới đâu, vốn là nguyên nhân
        // khiến việc mở 1 trích dẫn ở cuối tài liệu dài cảm giác chậm/giật.
        const pages: PDFPageProxy[] = [];
        const pageStartOffsets: number[] = [];
        let fullText = "";

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          if (cancelled) return;
          const page = await pdf.getPage(pageNumber);
          pages.push(page);
          pageStartOffsets.push(fullText.length);
          const textContent = await page.getTextContent();
          fullText += textContent.items
            .map((item) => ("str" in item ? item.str : ""))
            .join("");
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
        // Trang KHÁC (trước và sau các trang ưu tiên) được vẽ dần ở Bước C —
        // renderPage tự chèn đúng thứ tự trong DOM dù vẽ không tuần tự.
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

        // Vẽ 1 trang thành 1 pageWrapper HOÀN CHỈNH (canvas đã render + text
        // layer đã dựng) — KHÔNG tự chèn vào container. Chèn khi nào, vào
        // đâu do bên gọi quyết định (xem renderPage vs Bước B/quy trình
        // hoán đổi nguyên khối bên dưới) — tách riêng để có thể vẽ 1 trang
        // "chờ sẵn" (detached) rồi hoán đổi vào 1 lượt duy nhất, không có
        // khung hình trắng ở giữa.
        const buildPage = async (page: PDFPageProxy, pageNumber: number) => {
          const unscaledWidth = page.getViewport({ scale: 1 }).width;
          const fitScale =
            availableWidth > 0 ? availableWidth / unscaledWidth : 1;
          const scale = fitScale * renderZoom;
          const viewport = page.getViewport({ scale });

          const pageWrapper = document.createElement("div");
          pageWrapper.dataset.pageNumber = String(pageNumber);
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

          const ctx = canvas.getContext("2d");
          if (!ctx) return pageWrapper;
          const transform =
            outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;
          await page.render({ canvasContext: ctx, viewport, transform }).promise;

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

          return pageWrapper;
        };

        // Vẽ 1 trang RỒI CHÈN NGAY vào container đang sống — dùng cho Bước C
        // (vẽ nền, container đã có sẵn nội dung, cần chèn đúng thứ tự dù vẽ
        // không tuần tự tuyệt đối).
        const renderPage = async (page: PDFPageProxy, pageNumber: number) => {
          const pageWrapper = await buildPage(page, pageNumber);
          if (!pageWrapper) return;

          // Chèn đúng thứ tự trang dù các trang có thể được vẽ xong không
          // theo tuần tự tuyệt đối — tìm trang có số thứ tự lớn hơn gần nhất
          // để chèn trước nó, thay vì luôn appendChild (chỉ đúng khi vẽ tuần
          // tự từ đầu).
          const nextSibling = Array.from(container.children).find(
            (child) =>
              Number((child as HTMLElement).dataset.pageNumber) > pageNumber,
          );
          container.insertBefore(pageWrapper, nextSibling ?? null);
        };

        if (cancelled) return;

        // Bước B: vẽ (các) trang ƯU TIÊN thành pageWrapper HOÀN CHỈNH trước
        // — CHƯA đụng gì tới container đang sống (nội dung CŨ, đã được
        // requestZoom phóng to/nhỏ tạm bằng CSS transform, vẫn nguyên trên
        // màn hình suốt lúc này). Vẽ canvas xong mới hoán đổi.
        const sortedPriorityIndexes = [...priorityPageIndexes].sort(
          (a, b) => a - b,
        );
        const priorityWrappers: HTMLDivElement[] = [];
        for (const pageIndex of sortedPriorityIndexes) {
          if (cancelled) return;
          const wrapper = await buildPage(pages[pageIndex], pageIndex + 1);
          if (wrapper) priorityWrappers.push(wrapper);
        }
        if (cancelled) return;

        // HOÁN ĐỔI nguyên khối: xoá nội dung CŨ + chèn ngay (các) trang MỚI
        // đã vẽ xong ở trên, trong CÙNG 1 nhịp đồng bộ (không có await/
        // setTimeout xen giữa) — trình duyệt không vẽ lại màn hình giữa 2
        // dòng lệnh JS đồng bộ liền nhau, nên sẽ không có lấy 1 khung hình
        // trắng nào lọt vào giữa lúc xoá và lúc có nội dung mới, khác hẳn
        // cách cũ (xoá trước, vẽ sau — hở ra đúng khoảng trắng đang bị kêu).
        // Tiện thể trả containerRef về đúng scale thật (bỏ CSS transform
        // preview của requestZoom, nếu có) — tắt tạm transition khi làm việc
        // này (không thôi bị hoạt ảnh hoá dở dang), trả lại quyền cho
        // className (transition-transform) ngay sau qua 1 lần ép reflow, để
        // lần bấm zoom TIẾP THEO vẫn mượt bình thường.
        container.style.transition = "none";
        container.innerHTML = "";
        for (const wrapper of priorityWrappers) {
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
            // Thứ tự bắt buộc: đảm bảo chỗ cuộn + chừa chỗ cho toolbar TRƯỚC
            // khi đo — đo trước rồi mới nới chỗ sẽ ra số đo dựa trên bố cục
            // cũ (chưa nới), lại lệch y như bug ban đầu.
            ensureScrollRoom(scroller, container);
            applyScrollPaddingForToolbar(scroller, toolbarRef.current);
            const targetTop = measureTopAlignedScrollTop(scroller, mark);
            pendingScrollAnimation = animateScrollTo(scroller, targetTop);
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

        // Bước C: vẽ MỌI trang còn lại (cả trước lẫn sau các trang ưu tiên ở
        // Bước B) ở NỀN — dùng requestIdleCallback thay vì cứ vẽ liền tù tì,
        // để không giành khung hình với thao tác cuộn/tương tác của người
        // dùng.
        //
        // VẤN ĐỀ khi chèn trang NẰM TRƯỚC (số nhỏ hơn) trang đang xem: trang
        // mới chèn vào ĐẨY trang đang xem (và cả khung nhìn, vì scrollTop là
        // 1 giá trị pixel cố định, không tự "trôi theo" nội dung) xuống dưới
        // — coi như đang xem Điều 134 (chỉ 1-2 trang được vẽ ngay từ đầu),
        // lát sau Bước C âm thầm chèn xong các trang 1..133 ở TRÊN nó thì
        // khung nhìn (vẫn đứng yên ở đúng scrollTop cũ) sẽ lộ ra đúng NỘI
        // DUNG CỦA TRANG KHÁC (Điều 60, 70...) chứ không còn là Điều 134 nữa
        // — đúng hiện tượng "tự nhảy lung tung" đang gặp, càng zoom nhiều
        // lần (mỗi lần lại xoá vẽ lại từ đầu, Bước C lại chạy lại từ đầu)
        // càng dễ trúng đúng lúc nó đang chèn dở phía trên.
        //
        // Khắc phục: theo dõi 1 trang MỐC (đang thật sự hiển thị — ưu tiên
        // trang đang neo, nếu đổi zoom mà đã cuộn đi nơi khác; không thì
        // trang chứa đoạn trích), đo lại vị trí của nó trên màn hình trước/
        // sau mỗi lần chèn — hễ nó bị xê dịch (do trang mới chèn nằm phía
        // trên nó) là bù lại NGAY bằng đúng ngần ấy vào scrollTop, giữ cho
        // nội dung đang xem đứng yên tuyệt đối bất kể chèn thêm gì ở nền.
        //
        // BUG đã gặp (bấm 1 trích dẫn MỚI cách xa trích dẫn cũ, vd đang xem
        // Điều 160 bấm sang Điều 60): điều kiện dưới đây trước đây LUÔN ưu
        // tiên priorAnchor hễ nó tồn tại — kể cả khi isNewCitation=true.
        // priorAnchor lúc này lại là trang CŨ (160), tức "trang mốc" đứng
        // yên là trang mà người dùng VỪA RỜI ĐI, không phải trang họ vừa
        // cuộn animateScrollTo tới (60). Hậu quả: các trang chèn nền NẰM
        // GIỮA 60 và 160 (61..159) đẩy trang 160 xuống -> code bù lại
        // scrollTop để giữ 160 đứng yên -> nhưng bù kiểu đó lại đẩy khung
        // nhìn (đang đứng ở 60) TRÔI NGƯỢC LÊN, đúng hiện tượng "chèn 1 đống
        // ở giữa, đẩy mất Điều 60 tuốt lên trên". CHỈ dùng priorAnchor làm
        // mốc khi đây thực sự là đổi zoom trên CÙNG 1 trích dẫn
        // (!isNewCitation, khớp đúng nhánh restoreScrollAnchor ở trên) —
        // trích dẫn MỚI luôn phải neo theo trang đích MỚI (targetPageIndex),
        // đúng nơi animateScrollTo vừa đưa người dùng tới.
        const scrollAnchorPageNumber =
          !isNewCitation && priorAnchor
            ? Math.min(priorAnchor.pageNumber, pages.length)
            : targetPageIndex + 1;
        const scrollAnchorEl = container.querySelector<HTMLElement>(
          `[data-page-number="${scrollAnchorPageNumber}"]`,
        );
        const backgroundScroller = findScrollableAncestor(container);

        for (let i = 0; i < pages.length; i += 1) {
          if (priorityPageIndexes.includes(i)) continue;
          if (cancelled) return;
          await yieldToIdle();
          if (cancelled) return;

          const beforeTop =
            scrollAnchorEl && backgroundScroller
              ? scrollAnchorEl.getBoundingClientRect().top
              : null;
          await renderPage(pages[i], i + 1);
          // Bấm 1 trích dẫn MỚI (đổi hintsKey) trong lúc Bước C của lượt
          // TRƯỚC vẫn còn dở — cleanup đã set cancelled=true cho lượt cũ,
          // nhưng renderPage() ở trên là 1 await đang bay giữa chừng, không
          // "huỷ" ngay được — nó vẫn hoàn tất VÀ chèn xong trang vào DOM.
          // Nếu không chặn ở đây, dòng bù scrollTop ngay dưới sẽ chạy tiếp
          // dựa trên anchor CỦA TRÍCH DẪN CŨ, kéo scrollTop lệch NGAY GIỮA
          // lúc hiệu ứng cuộn mượt tới trích dẫn MỚI (animateScrollTo của
          // effect mới) đang chạy — đúng cảm giác "vừa cuộn tới nơi thì bị
          // kéo lệch" người dùng gặp phải. Kiểm tra lại cancelled ngay sau
          // await để lượt cũ dừng hẳn, không đụng thêm vào scrollTop nữa.
          if (cancelled) return;
          if (beforeTop !== null && scrollAnchorEl && backgroundScroller) {
            const afterTop = scrollAnchorEl.getBoundingClientRect().top;
            const delta = afterTop - beforeTop;
            if (delta !== 0) {
              backgroundScroller.scrollTop += delta;
            }
          }
        }
        if (hScrollBarRef.current && hScrollSpacerRef.current) {
          syncHorizontalScrollbar(container, hScrollBarRef.current, hScrollSpacerRef.current);
        }

        // Dọn khoảng đệm tạm (xem ensureScrollRoom) — giờ toàn bộ tài liệu đã
        // vẽ xong, chiều cao thật của nội dung tự nó đã đủ (nếu có) để cuộn,
        // không cần đệm giả nữa.
        removeScrollRoom(container);
      } catch (err) {
        // Lỡ văng lỗi giữa chừng thì vẫn phải trả containerRef về trạng thái
        // bình thường — không thôi panel kẹt phóng to/nhỏ, mất chỗ cuộn, hoặc
        // kẹt "transition: none" (lỡ văng ngay giữa đoạn tắt/bật tạm ở trên)
        // vĩnh viễn.
        container.style.transition = "";
        container.style.transform = "";
        zoomAnchorRef.current = null;
        removeScrollRoom(container);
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
  }, [isLoadingDoc, renderZoom, hintsKey]);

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
