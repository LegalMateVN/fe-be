"use client";

import {
  useEffect,
  useRef,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { useFloatingCornerStore } from "@/store/floating-corner-store";

// Makes one member of the floating corner group (store/floating-corner-
// store.ts) a handle the whole group is dragged by, with a mouse or a
// finger. A press that doesn't travel is still a press: the launcher
// opens, the card's buttons work. Spread the result on the element.

// How close to the window's edges the group may go.
const EDGE = 8;
// Travel (px) after which a press becomes a drag.
const DRAG_THRESHOLD = 5;
const MEMBER = "[data-floating-corner]";

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

// The group as rendered: every visible member, wherever it is.
function groupBox(): Box | null {
  let box: Box | null = null;
  for (const element of Array.from(document.querySelectorAll(MEMBER))) {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    box = box
      ? {
          left: Math.min(box.left, rect.left),
          top: Math.min(box.top, rect.top),
          right: Math.max(box.right, rect.right),
          bottom: Math.max(box.bottom, rect.bottom),
        }
      : { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
  }
  return box;
}

// The part of a move by (dx, dy) that keeps the group on screen. When the
// group is bigger than the window, its bottom-right end — where the
// launchers are — is the part kept.
function clampMove(box: Box, dx: number, dy: number) {
  const clamp = (value: number, low: number, high: number) =>
    Math.min(Math.max(value, low), high);
  return {
    dx: clamp(dx, EDGE - box.left, window.innerWidth - EDGE - box.right),
    dy: clamp(dy, EDGE - box.top, window.innerHeight - EDGE - box.bottom),
  };
}

let keepOnScreenQueued = false;

// Brings the group back on screen after the window shrank, the group grew
// (a new progress card above the launcher), or an offset saved on a wider
// screen. At most once a frame however many members ask: what it measures
// is the group as rendered, so two corrections before the next render
// would move it twice.
export function keepFloatingCornerOnScreen() {
  if (keepOnScreenQueued) return;
  keepOnScreenQueued = true;
  requestAnimationFrame(() => {
    keepOnScreenQueued = false;
    const box = groupBox();
    if (!box) return;
    const { dx, dy } = clampMove(box, 0, 0);
    if (dx === 0 && dy === 0) return;
    const { offset, setOffset } = useFloatingCornerStore.getState();
    setOffset({ x: offset.x + dx, y: offset.y + dy });
  });
}

export function useFloatingCorner() {
  const offset = useFloatingCornerStore((state) => state.offset);
  const isDragging = useFloatingCornerStore((state) => state.isDragging);
  // The click that ends a drag isn't a press.
  const justDraggedRef = useRef(false);

  useEffect(() => {
    // Its own listener per member: the same function added twice would
    // be one listener, removed for all when the first member unmounts.
    const onResize = () => keepFloatingCornerOnScreen();
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = useFloatingCornerStore.getState().offset;
    const box = groupBox();
    let moved = false;

    // On the window, not captured by the element: capturing at the press
    // would send the click of a button inside a card to the card.
    const onMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      const rawX = moveEvent.clientX - startX;
      const rawY = moveEvent.clientY - startY;
      if (!moved && Math.hypot(rawX, rawY) < DRAG_THRESHOLD) return;
      if (!moved) {
        moved = true;
        useFloatingCornerStore.getState().setDragging(true);
      }
      const { dx, dy } = box ? clampMove(box, rawX, rawY) : { dx: rawX, dy: rawY };
      useFloatingCornerStore
        .getState()
        .setOffset({ x: origin.x + dx, y: origin.y + dy });
    };
    // A fast move outruns the group, and the pointer passes over the page
    // under it: the browser would start dragging a link there (ending
    // this gesture with a pointercancel) or selecting its text.
    const onNativeDrag = (nativeEvent: Event) => nativeEvent.preventDefault();
    const onEnd = (endEvent: PointerEvent) => {
      if (endEvent.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      window.removeEventListener("dragstart", onNativeDrag);
      window.removeEventListener("selectstart", onNativeDrag);
      if (!moved) return;
      useFloatingCornerStore.getState().setDragging(false);
      // The click (if any) comes right after this pointerup, in the same
      // task; a drag released elsewhere has none, and must not eat the
      // next real one.
      justDraggedRef.current = true;
      setTimeout(() => {
        justDraggedRef.current = false;
      }, 0);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    window.addEventListener("dragstart", onNativeDrag);
    window.addEventListener("selectstart", onNativeDrag);
  };

  const onClickCapture = (event: ReactMouseEvent<HTMLElement>) => {
    if (!justDraggedRef.current) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const style: CSSProperties = {
    // `translate`, not `transform`: the panels' and buttons' own
    // animations use transform.
    translate: `${offset.x}px ${offset.y}px`,
    // A finger on it drags it instead of scrolling the page.
    touchAction: "none",
    userSelect: "none",
    WebkitUserSelect: "none",
    ...(isDragging ? { transition: "none", cursor: "grabbing" } : null),
  };

  return {
    "data-floating-corner": "",
    onPointerDown,
    onClickCapture,
    style,
  };
}
