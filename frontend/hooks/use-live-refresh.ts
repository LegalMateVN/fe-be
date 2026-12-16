"use client";

import { useEffect, useRef } from "react";

// There is no realtime gateway yet (notifications are polled), so a page
// whose buttons depend on what someone else just did (the voucher
// campaigns: the admin submits, the accountant's Approve button appears)
// asks the server again: every few seconds while the tab is visible, when
// the tab or window comes back, and when the notification bell asks
// (a notification opened, or a new one arrived).
const PAGE_REFRESH_EVENT = "legalmate:page-refresh";
const DEFAULT_INTERVAL_MS = 5_000;

export function requestPageRefresh(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(PAGE_REFRESH_EVENT));
}

export function useLiveRefresh(
  refresh: () => void,
  intervalMs: number = DEFAULT_INTERVAL_MS,
): void {
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  });

  useEffect(() => {
    const run = () => latest.current();
    const runWhenVisible = () => {
      if (document.visibilityState === "visible") run();
    };
    const timer = setInterval(runWhenVisible, intervalMs);
    window.addEventListener("focus", runWhenVisible);
    document.addEventListener("visibilitychange", runWhenVisible);
    window.addEventListener(PAGE_REFRESH_EVENT, run);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", runWhenVisible);
      document.removeEventListener("visibilitychange", runWhenVisible);
      window.removeEventListener(PAGE_REFRESH_EVENT, run);
    };
  }, [intervalMs]);
}
