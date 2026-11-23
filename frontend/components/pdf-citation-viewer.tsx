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
  // Ratio (0 = page top aligns with scroller top) — used to scroll back to
  // the EXACT relative position after a zoom change (every page's size
  // changes), instead of keeping the old scrollTop (meaningless once the
  // layout changed) or just resetting to the top.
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

// A SEPARATE horizontal scrollbar, pinned to the bottom of the viewport
// (see the JSX at the end of the component) — containerRef still keeps
// overflow-x-auto on itself so trackpad/touch swipes still work, but its
// OWN native scrollbar sits at the bottom of the ENTIRE containerRef, i.e.
// the bottom of the WHOLE document (containerRef's height is the sum of
// every page stacked together, vertical scrolling is handled by an
// ancestor OUTSIDE it) — tens of thousands of px below the current
// viewport, effectively useless while viewing any page in the middle of
// the document. This fake bar is just a few-px-tall overflow-x-auto strip
// containing a spacer as wide as containerRef's real scrollWidth, to
// produce the same horizontal scroll "range", then keeps scrollLeft in
// sync both ways with containerRef via onScroll.
function syncHorizontalScrollbar(
  container: HTMLElement,
  bar: HTMLElement,
  spacer: HTMLElement,
): void {
  const hasOverflow = container.scrollWidth > container.clientWidth + 1;
  bar.style.height = hasOverflow ? "14px" : "0px";
  spacer.style.width = `${container.scrollWidth}px`;
}

// Computes the scrollTop needed to place the target near the TOP of the
// scroll viewport DIRECTLY (leaving a gap equal to the sticky zoom
// toolbar's height, topPadding) using getBoundingClientRect — instead of
// using target.scrollIntoView() and "measuring then restoring" like
// before: scrollIntoView() can also scroll ANY ancestor frames OUTSIDE the
// scroller itself (if any) to bring the target into view, but the old
// function only measured/restored the scroller's own scrollTop — whatever
// outer frame scrollIntoView() nudged never got compensated, and combined
// with the scroller's own scroll animation right after, that produced
// OVER-SCROLLING (the exact bug that was hit). Computing it by hand with
// absolute coordinates touches exactly one thing: the scroller's own
// scrollTop, with no other side effect.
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

// Hand-rolls the scroll animation via rAF instead of
// scrollIntoView({behavior:"smooth"}) — the browser's built-in smooth API
// gets FORCED to instant by the OS/browser itself when the user has
// "reduce motion" enabled (prefers-reduced-motion): behavior:"smooth"
// silently becomes identical to behavior:"auto" (an instant jump) without
// the code ever knowing. Tweening scrollTop by hand always shows the
// intended rolling effect, regardless of the viewer's system setting.
//
// Takes an extra `isCancelled` — the effect calling this function can be
// superseded by a NEWER effect run partway through (e.g. a ResizeObserver
// detecting the container's width changed right as the document just
// finished revealing enough content to show a vertical scrollbar, which
// triggers a fresh render pass) — the old run still has an rAF loop
// flying mid-air that does NOT know it has been superseded unless asked,
// and would keep adjusting scrollTop, OVERWRITING the new run's result
// right after (2 runs racing, the old one wins on the final frame simply
// because it happened to finish LAST). Stop as soon as cancellation is
// detected so only one run ever has full authority over scrollTop.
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

// requestIdleCallback instead of setTimeout(0) — lets the browser pick a
// genuinely idle moment to run (yielding to any ongoing animation/scroll),
// instead of a fixed short delay that immediately contends for the main
// thread with rendering the next page's canvas (which is fairly heavy),
// which is what made the smooth scroll effect prone to stutter/frame
// skips mid-animation.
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

// Re-renders the PDF by hand with pdf.js (canvas per page) instead of
// opening the raw PDF URL — this is the only way to overlay an invisible
// text layer on top of the canvas to find and highlight the exact cited
// passage; letting the browser render the PDF itself (an <embed> tag /
// direct URL) doesn't allow reaching inside it.
export function PdfCitationViewer({ data, hints, onError }: PdfCitationViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Measures the zoom toolbar's real height (sticky, overlaying the top of
  // the scroll viewport) so scroll-padding-top can be declared to match it
  // exactly — hardcoding a fixed number would silently drift out of sync
  // whenever the toolbar's content/button sizes change later.
  const toolbarRef = useRef<HTMLDivElement>(null);
  // The fake horizontal scrollbar pinned to the bottom of the viewport —
  // see syncHorizontalScrollbar.
  const hScrollBarRef = useRef<HTMLDivElement>(null);
  const hScrollSpacerRef = useRef<HTMLDivElement>(null);
  // Guards against an infinite loop when the two onScroll handlers
  // (containerRef <-> hScrollBarRef) keep syncing scrollLeft back and
  // forth into each other.
  const isSyncingHScrollRef = useRef(false);
  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  // Remembers the EXACT citation (not just "have we ever scrolled") last
  // navigated to — needs to distinguish two easily-confused situations:
  // (a) the user clicked a DIFFERENT citation but in the SAME document
  // (the component doesn't remount since documentId didn't change, only
  // hints did) -> must smooth-scroll to the NEW spot, versus (b) only the
  // zoom changed on the SAME citation -> just needs to re-position
  // instantly, no scroll animation. null means no navigation has happened
  // yet for the current document (reset in the load effect below whenever
  // `data` changes).
  const lastScrolledHintsKeyRef = useRef<string | null>(null);
  // hints is a new object on every parent re-render — reduce it to a
  // stable string to compare "is this the same citation", used as the
  // dependency instead of the `hints` object itself (which would re-run
  // the effect on EVERY unrelated re-render if used directly).
  const hintsKey = `${hints.article ?? ""}|${hints.clause ?? ""}|${hints.point ?? ""}|${hints.q ?? ""}|${hints.page ?? ""}`;
  // The file whose pdf is in pdfRef. Loading = a different file came in:
  // derived, so switching files shows the spinner on that very render
  // instead of setting state from the load effect.
  const [loadedData, setLoadedData] = useState<ArrayBuffer | null>(null);
  const isLoadingDoc = loadedData !== data;
  // Progress of the text scan looking for the page containing the citation
  // (Step A below) — null means no scan is in progress. A real legal
  // document (a few hundred pages) scanned for the FIRST TIME (nothing yet
  // in pdf.js's internal cache — the first time this document is opened,
  // or switching to a different document) can take a few seconds; showing
  // nothing during that time can make the user think it's frozen.
  // Switching to a different citation within the SAME document returns
  // quickly since pdf.js already has the pages scanned, so this progress
  // rarely gets a chance to show.
  const [scanProgress, setScanProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  // Legal PDF pages are usually print-sized (small text) — default to
  // fit-to-panel-width so the overview doesn't overflow horizontally, and
  // let the reader zoom in with +/- when they need to read closely (like
  // any regular PDF viewer: fit width + manual zoom), instead of trying to
  // cram tiny text to exactly fit a narrow panel.
  const [zoom, setZoom] = useState(1);
  // The zoom level ACTUALLY rendered onto canvas — deliberately SEPARATED
  // from `zoom` (the displayed value, updated immediately on +/- clicks)
  // and only updated AFTER a debounce delay. Re-rendering canvas for every
  // page is expensive (can take hundreds of ms for a long document) — if
  // re-rendered immediately on every click it would both stutter and
  // waste work if the user clicks +/- repeatedly in a row. While waiting
  // for the debounce, containerRef only scales up/down TEMPORARILY via a
  // CSS transform (see requestZoom) for an instantly smooth feel like
  // ctrl+scroll-wheel, without re-rendering anything.
  const [renderZoom, setRenderZoom] = useState(1);
  // The zoom level ACTUALLY currently rendered in the DOM — used to
  // compute the CSS preview ratio (nextZoom / renderedZoomRef.current) on
  // every +/- click.
  const renderedZoomRef = useRef(1);
  const zoomDebounceTimerRef = useRef<number | null>(null);
  // The anchor point (LOCAL, unscaled coordinates, inside containerRef)
  // that stays fixed on screen throughout one zoom BURST — locked in ONCE
  // on the FIRST +/- click of that burst (the exact center of the
  // viewport AT THAT MOMENT), then every subsequent click within the same
  // burst (before the debounce commits) reuses this exact same anchor
  // point — not recomputed against the mid-transform state, since that
  // would be measuring a moving target. Reset to null as soon as the real
  // image finishes re-rendering (a new burst starts from there). This
  // makes zooming always "grow" from the exact spot being viewed, like the
  // browser's ctrl+scroll-wheel, instead of always growing from the top of
  // the document and then snapping back to the old spot once rendering
  // finishes.
  const zoomAnchorRef = useRef<{ x: number; y: number } | null>(null);
  // Click-and-drag panning by mouse when zoomed in past the horizontal
  // viewport — the browser doesn't natively allow click-hold-drag to
  // scroll (only a thin scrollbar, easy to miss). Only captures mouse
  // events (pointerType === "mouse"), LEAVING touch input untouched so
  // normal horizontal/vertical swipe-to-scroll still works as the browser
  // default (on phones).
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

  // Clicking +/- only changes the immediate FEEL via a CSS transform
  // (smooth, instant, like the browser's ctrl+scroll-wheel) — actually
  // re-rendering the canvas at the new resolution (heavy, can take a
  // moment for long documents) is debounced, running only once AFTER the
  // user stops clicking for ~300ms. While waiting, containerRef still
  // shows the OLD content as-is (only scaled via transform) so there's no
  // blank gap or flicker.
  const requestZoom = (nextZoom: number) => {
    setZoom(nextZoom);

    const container = containerRef.current;
    if (container) {
      // Lock the anchor point ONCE for this whole zoom burst (see the
      // zoomAnchorRef note above) — reduced to local (unscaled)
      // coordinates inside containerRef. The vertical axis is
      // DELIBERATELY anchored to the TOP of the viewport (not the center)
      // — matching the exact point that captureScrollAnchor/
      // restoreScrollAnchor below use to preserve position after the real
      // re-render (they always anchor by "top of the scroll viewport").
      // Anchoring at a different point (e.g. the center) would make the
      // preview while waiting for the debounce and the final result after
      // the real render disagree, producing exactly the "snaps back"
      // feeling being fixed here.
      if (!zoomAnchorRef.current) {
        const scroller = findScrollableAncestor(container);
        const containerRect = container.getBoundingClientRect();
        // The horizontal axis is ALSO anchored to the EXACT left edge of
        // the current viewport (not the center) — same reasoning as the
        // vertical axis: containerRef.scrollLeft is NEVER adjusted after
        // the real render (there's no equivalent of restoreScrollAnchor
        // for the horizontal axis), so the true "resting" position after
        // rendering finishes is always exactly the left edge being viewed
        // at the moment zoom was clicked. Anchoring the preview at the
        // center (different from the true resting point) used to make the
        // preview image look like it "grows from the middle" and then
        // snap back to the left edge as soon as the real image replaced
        // it.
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

  // Two-way syncs scrollLeft between the real document (containerRef,
  // scrollable by swipe/drag/trackpad) and the fake horizontal scrollbar
  // pinned to the bottom of the viewport — uses the isSyncingHScrollRef
  // flag so the two sides don't keep firing "scroll" back and forth at
  // each other forever.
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

  // Re-renders canvas to match the CURRENT viewport width exactly —
  // needed because the source panel can now be resized by dragging (see
  // chat-interface.tsx), but the Step 2 effect below only reads
  // container.clientWidth ONCE each time IT ITSELF re-renders (on a
  // zoom/citation change) — nothing tells it the PARENT just resized it.
  // Without this ResizeObserver, widening the panel leaves blank space
  // until the user happens to click +/- (accidentally triggering a
  // re-render) to fit the new size. Debounced 200ms exactly like zoom
  // (requestZoom) — dragging the panel fires resize events continuously,
  // the whole page can't be re-rendered on every single pixel.
  const lastObservedWidthRef = useRef(0);
  const [widthRenderTrigger, setWidthRenderTrigger] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let debounceTimer: number | null = null;

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (!width) return;

      // The first measurement (mount, or reopening the panel) just
      // records the baseline — the main render effect already fit the
      // width correctly at that point, no need to re-render again right
      // away.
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

  // Step 1: load + parse the PDF file — only re-runs when switching to a
  // different file, NOT when the user clicks zoom (re-parsing the whole
  // file is expensive, while zoom only needs the canvas redrawn at a new
  // scale).
  useEffect(() => {
    let cancelled = false;
    pdfRef.current = null;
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
        // Static file copied by hand from
        // node_modules/pdfjs-dist/build/pdf.worker.min.mjs (see
        // public/pdf.worker.min.mjs) — upgrading pdfjs-dist requires
        // re-copying this file, a mismatched worker version will error at
        // runtime.
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        // pdf.js "detaches" the ArrayBuffer (transfers it to the worker)
        // after use — pass a copy to avoid an error if the component
        // re-renders.
        const loadingTask = pdfjsLib.getDocument({ data: data.slice(0) });
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        pdfRef.current = pdf;
        setZoom(1);
        setRenderZoom(1);
        setLoadedData(data);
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

  // Step 2: re-renders every page at the current zoom — re-runs when the
  // pdf just finished loading, when zoom changes, OR when switching to a
  // DIFFERENT CITATION (hintsKey) even while staying on the same document
  // (the component doesn't remount in that case, see the
  // lastScrolledHintsKeyRef note above).
  useEffect(() => {
    if (isLoadingDoc || !pdfRef.current) return;
    const pdf = pdfRef.current;
    const container = containerRef.current;
    if (!container) return;

    // Turns off CSS scroll anchoring (ON by default on every
    // overflow:auto viewport in Chrome/Firefox/Edge) on the parent scroll
    // container — the browser has its OWN, AUTOMATIC mechanism that
    // shifts scrollTop whenever the layout inside changes, to "feel like"
    // it kept the current view position. This mechanism picks its own
    // "anchor point" heuristically, which can fight with the
    // animateScrollTo/restoreScrollAnchor logic done by hand right below
    // (both adjusting scrollTop within the same render pass) — turned off
    // here entirely so there's only one source of truth deciding the
    // scroll position. Must be turned off on the EXACT element that is
    // overflow:auto/scroll (not containerRef, which is only the content
    // inside it) to actually disable the whole mechanism for that scroll
    // viewport.
    const scrollerToDisableAnchoring = findScrollableAncestor(container);
    if (scrollerToDisableAnchoring) {
      scrollerToDisableAnchoring.style.overflowAnchor = "none";
    }

    let cancelled = false;

    (async () => {
      try {
        const pdfjsLib = await import("pdfjs-dist");

        // Only need to remember which page/position is currently being
        // viewed, to instantly scroll back to the exact same spot, when
        // the ZOOM changes on the SAME citation (no animation needed,
        // just avoid jumping around randomly). A NEW citation (including
        // the very first open) always prioritizes smooth-SCROLLING to the
        // exact cited passage instead of keeping the old position — see
        // the isNewCitation decision below.
        const isFirstRenderEver = lastScrolledHintsKeyRef.current === null;
        const isNewCitation = lastScrolledHintsKeyRef.current !== hintsKey;
        const priorAnchor = isFirstRenderEver
          ? null
          : captureScrollAnchor(container);

        // Render at a bit more resolution than devicePixelRatio so
        // pinch-zoom/browser-zoom (outside the +/- buttons' own range)
        // don't immediately look blurry.
        const outputScale = (window.devicePixelRatio || 1) * 1.5;
        const availableWidth = container.clientWidth || 0;

        // Step A: a quick text-only scan (getTextContent, no canvas
        // rendering) to find out which PAGE the cited passage is on first
        // — far cheaper than page.render(). This means the whole document
        // (which can be dozens of pages) doesn't need to finish rendering
        // before it's known where to scroll to, which used to be why
        // opening a citation near the end of a long document felt
        // slow/janky.
        //
        // Scanned in PARALLEL BATCHES (not one page at a time, in
        // sequence) — sequential means hundreds of round trips through
        // pdf.js's worker back to back, which for a real legal document
        // (a few hundred pages, dense text) is slow enough that the panel
        // stays blank for quite a while, FEELING frozen even though it's
        // actually still working. Limited to batches (not
        // Promise.all-ing the whole document at once) so the worker
        // doesn't get flooded with every request at the same time.
        // pageTexts is kept separate from fullText because the
        // COMPLETION order of pages within one batch isn't guaranteed to
        // match page order — everything must be collected first, then
        // joined in the CORRECT order below, otherwise pageStartOffsets
        // would be wrong.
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
              // pdf.js marks line-end boundaries with an `hasEOL` flag on
              // the item (usually paired with an EMPTY str), NOT with an
              // actual space/newline character in str — concatenating
              // item.str values directly (ignoring this flag) glues two
              // consecutive lines into one word (e.g. "Điều 1của Nghị
              // quyết", "Hình sựBộ luật Hình sự..."), which makes search
              // patterns that require whitespace (\s+, see
              // toFlexiblePattern in citation-match.ts) fail to match
              // right at that line boundary.
              // .normalize("NFC") — a font embedded in the PDF may encode
              // some Vietnamese accented characters as a COMBINING
              // sequence (base letter + separate accent mark, e.g. "â" +
              // a standalone acute accent) instead of a single precomposed
              // code point ("ấ"), depending on the font/glyph — whereas
              // citation.content from the AI service is always in
              // precomposed (NFC) form. The same-looking character
              // compares completely differently as a string unless both
              // are normalized to the same form before matching.
              // Normalize RIGHT AFTER assembling one page (not after
              // joining every page and normalizing once) so each page's
              // length matches `pageStartOffsets` computed below.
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

        // A scanned page has no text layer for getTextContent() to find
        // anything in — quickMatch stays null even though the citation is
        // otherwise perfectly valid. hints.page (set from the chunk's
        // start page at ingestion time, see LegalChunker on the AI
        // service side) is the fallback: land on the right PAGE even when
        // the exact passage can't be located within it. Only trusted when
        // it's an actual page number (>= 1) — old citations/documents
        // ingested before this field existed have it as null/undefined,
        // in which case the pre-existing default (last page) is kept.
        const hasPageHint =
          typeof hints.page === "number" &&
          Number.isFinite(hints.page) &&
          hints.page >= 1;

        let targetPageIndex = hasPageHint
          ? Math.min(Math.max(0, hints.page! - 1), pages.length - 1)
          : pages.length - 1;
        if (quickMatch) {
          targetPageIndex = 0;
          for (let i = pageStartOffsets.length - 1; i >= 0; i -= 1) {
            if (pageStartOffsets[i] <= quickMatch.start) {
              targetPageIndex = i;
              break;
            }
          }
        }
        // Pages that need to be rendered with PRIORITY (Step B) — ONLY the
        // pages that actually need to show something meaningful right
        // away: the page holding the cited passage (targetPageIndex), AND
        // the anchored page (priorAnchor, when zoom changed while the user
        // had previously scrolled elsewhere) IF different from the page
        // above — no longer rendering sequentially from page 1 onward
        // (which used to make opening/zooming a citation in the
        // middle/end of a long document wait for all the unrelated pages
        // before it to finish rendering first, causing a freeze/jank).
        // Other pages (before and after the priority ones) are rendered
        // gradually in Step C.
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

        // A single page's dimensions (matching fit-width + the current
        // renderZoom) — only measures the viewport, does NOT render
        // canvas, so it's cheap and synchronous.
        const computeViewport = (page: PDFPageProxy) => {
          const unscaledWidth = page.getViewport({ scale: 1 }).width;
          const fitScale =
            availableWidth > 0 ? availableWidth / unscaledWidth : 1;
          return page.getViewport({ scale: fitScale * renderZoom });
        };

        // Creates an EMPTY pageWrapper that is ALREADY sized correctly —
        // the key to eliminating the whole class of "scroll gets
        // pushed/jumps while painting content" bugs: rendering the real
        // canvas inside a wrapper that's already sized (paintPage below)
        // doesn't change its width/height at all, so it never shifts ANY
        // other page — no more need to measure/compensate scrollTop when
        // painting content, regardless of whether that page comes before
        // or after where the user is currently looking, or whether the
        // user scrolled elsewhere in the meantime.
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

        // Paints the real canvas + text layer into the placeholder that
        // already exists (does not change its width/height — see
        // buildPlaceholder).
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
              // Positioning formula matching exactly what pdf.js's own
              // text layer uses (text_layer.js appendText) —
              // fontAscent approximates 80% of fontHeight, which is
              // enough for this invisible text layer (only used for
              // search/highlight, not for text selection) to sit at the
              // right position over the canvas.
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
              // .normalize("NFC") — same note as in the quick fullText
              // scan step above: the same accented character can come
              // from the font as a combining sequence, must be reduced to
              // the same form as the citation content before
              // flattenTextNodes joins these text nodes together for
              // matching/highlighting.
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

            // pdf.js marks line-end boundaries with an `hasEOL` flag
            // (usually paired with an empty str, skipped in the branch
            // above) — inserting nothing for this boundary would make the
            // invisible text layer used for search/highlighting
            // (flattenTextNodes in citation-match.ts, which joins text
            // nodes WITHOUT any separator character) glue two lines into
            // one word, the exact same bug fixed in the quick fullText
            // scan step above. `position: absolute` with no coordinates
            // so it doesn't affect layout — "\n" itself isn't a visible
            // glyph so no need to set color/size.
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

        // Step B: create placeholders for EVERY page (cheap, synchronous,
        // no canvas rendering) then swap them in ALL AT ONCE — the
        // document's true total height is CORRECT RIGHT FROM HERE, before
        // any canvas is painted. This is the core difference from the old
        // approach (which only rendered 1-2 priority pages first, then
        // inserted the rest in the background, requiring
        // measuring/compensating scrollTop on every insert — fragile
        // whenever the user scrolled during that time, never truly
        // stable). Now painting canvas into an already-sized placeholder
        // doesn't shift any page anymore, so scrolling to the exact cited
        // passage below no longer depends on the order/speed of
        // background painting.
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

        // Zoom changed on the SAME citation: restore the EXACT position
        // being viewed right after this swap — only needs to be done ONCE
        // here (not repeated on every subsequent page paint like before)
        // since from this point on no page changes size anymore.
        if (!isNewCitation && priorAnchor) {
          restoreScrollAnchor(container, priorAnchor);
        }

        // Paint the real content IMMEDIATELY for the PRIORITY page(s) —
        // the page holding the cited passage, and the anchored page (if
        // zoom changed while the user had scrolled elsewhere) — so
        // content/highlight/scroll appears right away, without waiting
        // for the whole document to finish rendering first.
        for (const pageIndex of priorityPageIndexes) {
          if (cancelled) return;
          await paintPage(pages[pageIndex], pageIndex + 1);
        }
        if (cancelled) return;

        // Always highlights the cited passage if present (whether this is
        // a new citation or just a zoom change) — but only SCROLLS to the
        // exact cited passage (pinned near the top, possibly shifting the
        // horizontal position too since it uses scrollIntoView) when this
        // is TRULY a NEW citation (including the first open). Changing
        // zoom on the SAME citation already being viewed ALWAYS keeps the
        // current view position (priorAnchor) — the user may have
        // scrolled elsewhere to read more context before clicking +/-,
        // zooming in/out shouldn't drag them back to the original cited
        // passage (this used to cause exactly the "jumps to top + shifts
        // horizontally" feeling on every zoom change).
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
            // No longer needs an "ensureScrollRoom" step — every
            // placeholder (including pages not yet canvas-painted) is
            // already in place from Step B so the total height is
            // already correct FROM THE START, always enough room to
            // scroll the cited passage to the top regardless of which
            // page it falls on. Leaves a gap equal to the sticky zoom
            // toolbar's height (+16px) so the cited passage isn't
            // obscured by it.
            const topPadding = (toolbarRef.current?.offsetHeight ?? 0) + 16;
            const targetTop = computeTopAlignedScrollTop(scroller, mark, topPadding);
            pendingScrollAnimation = animateScrollTo(
              scroller,
              targetTop,
              () => cancelled,
            );
          } else if (!quickMatch && hasPageHint) {
            // No text-layer match (typically a scanned page — see
            // hasPageHint above) but the citation still names a page:
            // land there instead of leaving the viewer at whatever
            // position it happened to already be in. targetPageIndex was
            // already resolved from hints.page above, and that page was
            // already painted (it's in priorityPageIndexes), so its
            // wrapper exists in the DOM by this point.
            const pageWrapper = container.querySelector<HTMLElement>(
              `[data-page-number="${targetPageIndex + 1}"]`,
            );
            const pageScroller = pageWrapper
              ? findScrollableAncestor(container)
              : null;
            if (pageWrapper && pageScroller) {
              const topPadding = (toolbarRef.current?.offsetHeight ?? 0) + 16;
              const targetTop = computeTopAlignedScrollTop(
                pageScroller,
                pageWrapper,
                topPadding,
              );
              pendingScrollAnimation = animateScrollTo(
                pageScroller,
                targetTop,
                () => cancelled,
              );
            } else if (priorAnchor) {
              restoreScrollAnchor(container, priorAnchor);
            }
          } else if (priorAnchor) {
            restoreScrollAnchor(container, priorAnchor);
          }
        } else if (priorAnchor) {
          restoreScrollAnchor(container, priorAnchor);
        }
        lastScrolledHintsKeyRef.current = hintsKey;

        // Waits for the smooth-scroll animation (if any) to FULLY finish
        // before touching the main thread again — painting canvas while
        // the animation is still running easily causes stutter/frame
        // skips, looking "janky" instead of a smooth roll.
        if (pendingScrollAnimation) {
          await pendingScrollAnimation;
          if (cancelled) return;
        }

        // Step C: paint the real canvas for EVERY remaining page in the
        // BACKGROUND — uses requestIdleCallback instead of painting
        // straight through, so it doesn't compete for frames with the
        // user's scrolling/interaction. FUNDAMENTALLY different from
        // before: the placeholder for EVERY page (including these
        // remaining ones) already exists at the correct size from Step B
        // — painting canvas inside a placeholder whose size doesn't
        // change never shifts any other page. No more need to
        // measure/compensate scrollTop here (no need to track any
        // "anchor page" at all) — whether the user stays put at the exact
        // cited passage or scrolls off to keep reading, their position is
        // never disturbed by this background painting.
        const backgroundScroller = findScrollableAncestor(container);
        const remainingPageIndexes = new Set<number>();
        for (let i = 0; i < pages.length; i += 1) {
          if (!priorityPageIndexes.includes(i)) remainingPageIndexes.add(i);
        }

        while (remainingPageIndexes.size > 0) {
          if (cancelled) return;
          await yieldToIdle();
          if (cancelled) return;

          // Prioritizes painting the page CLOSEST to the current view
          // first — this is only so content appears near where the user
          // is reading sooner, it does NOT affect the accuracy of the
          // scroll position (no longer dependent on paint order at all).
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
        // Even if an error is thrown partway through, containerRef must
        // still be returned to a normal state — otherwise the panel gets
        // permanently stuck zoomed or stuck with "transition: none" (if
        // the error hit right in the middle of the temporary
        // disable/enable section above).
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
        // rounded-b-md (NOT rounded on top) — this bar is sticky top-0,
        // sitting flush against the top of the scroll viewport. Rounding
        // both top corners (the old rounded-md) left two small triangular
        // gaps at the corners, exposing the PDF page content (white
        // background) behind it — very visible against the dark
        // background in dark mode, looking like a bug. Only the bottom two
        // corners are rounded, since the top edge is flush with the
        // viewport's top and needs no rounding.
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
        // Hides this div's OWN native horizontal scrollbar — it sits at
        // the bottom of the ENTIRE document (this div's height is the sum
        // of every page stacked together), i.e. tens of thousands of px
        // below the current viewport when viewing the middle of the
        // document, effectively unreachable. The horizontal scrollbar
        // that's actually usable is the fake one pinned to the bottom of
        // the viewport below (hScrollBarRef).
        // transition-transform: lets the TEMPORARY zoom in/out effect (CSS
        // transform, see requestZoom) run smoothly — no longer set by hand
        // via style.transition in the effect, this className is now the
        // single source declaring the transition.
        className="cursor-grab overflow-x-auto select-none scrollbar-none transition-transform duration-200 ease-out [&::-webkit-scrollbar]:hidden"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onScroll={handleContainerScroll}
      />

      {/* Fake horizontal scrollbar, pinned to the BOTTOM OF THE VIEWPORT
          (sticky bottom-0, mirroring the sticky zoom bar at top-0 above) —
          the "virtual" width (spacer) always matches containerRef's real
          scrollWidth, only shown (height > 0) when the document actually
          overflows horizontally (see syncHorizontalScrollbar). This way,
          no matter which page of a long document is being viewed,
          zooming in always keeps a horizontal scrollbar within reach right
          below the viewport, without needing to scroll all the way to the
          end of the document or rely solely on swipe/drag. */}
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
