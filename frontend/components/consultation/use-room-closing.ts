"use client";

import { useEffect, useRef, useState } from "react";

// The longest delay setTimeout honours (about 24.8 days).
const MAX_DELAY_MS = 2 ** 31 - 1;
// The server decides with its own clock: asking a moment after the
// closing time, then again every few seconds while the room still says
// open, covers a clock that runs a little ahead.
const CLOSE_SLACK_MS = 1000;
const RETRY_MS = 5000;

// The room of a consultation closes a few minutes after its end time
// (phase2-data-model.md §4, "Kết thúc"). Between the two this counts the
// seconds left, for the line that warns both sides; outside it, null. At
// the closing time it calls `onClosed`, so the room refetches and the
// composer or the call closes on time rather than at the next poll.
export function useRoomClosing(
  consultation: { endAt: string; closesAt: string } | null | undefined,
  onClosed: () => void,
): number | null {
  const endAt = consultation ? Date.parse(consultation.endAt) : null;
  const closesAt = consultation ? Date.parse(consultation.closesAt) : null;
  const [now, setNow] = useState(() => Date.now());
  const onClosedRef = useRef(onClosed);
  useEffect(() => {
    onClosedRef.current = onClosed;
  }, [onClosed]);

  useEffect(() => {
    if (endAt === null || closesAt === null) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const at = Date.now();
      setNow(at);
      if (at >= closesAt + CLOSE_SLACK_MS) {
        onClosedRef.current();
        timer = setTimeout(tick, RETRY_MS);
        return;
      }
      // Once a second while counting down; otherwise straight to the end.
      const next = at >= endAt ? 1000 : endAt - at;
      timer = setTimeout(tick, Math.min(next, MAX_DELAY_MS));
    };
    // Not called directly: setting state in an effect body cascades renders.
    timer = setTimeout(tick, 0);
    return () => clearTimeout(timer);
  }, [endAt, closesAt]);

  if (endAt === null || closesAt === null) return null;
  if (now < endAt || now >= closesAt) return null;
  return Math.ceil((closesAt - now) / 1000);
}

// "4:59".
export function countdownText(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
