"use client";

import { useEffect } from "react";

// Sets the browser tab title for a specific page (like Gemini/ChatGPT:
// each page/conversation gets its own tab name) — replacing the fixed
// static "Legal AI Chatbot" title declared in app/layout.tsx.
//
// 2 "cleaner" approaches were TRIED and BOTH FAILED, verified with a
// MutationObserver + polling (document.title read back IMMEDIATELY after
// assignment still shows the correct new value, but gets silently
// overwritten back to the root layout's static metadata by the Next.js
// App Router only ~20ms later, even though no code in this app does that
// itself):
//   1) document.title = "..." directly inside a useEffect — gets
//      overwritten.
//   2) Rendering a declarative <title>...</title> directly (React 19
//      should "hoist" it to <head> and dedupe, the later/deeper-rendered
//      tag winning) — ALSO got overwritten the exact same way, showing
//      that Next's internal metadata-syncing mechanism doesn't
//      participate in React 19-style deduping, it actively forces its own
//      value back based on the metadata resolved for the current route.
// The ONLY approach that works: actively "holding" the value with a
// MutationObserver — the moment <title> is seen changed away from the
// desired value (regardless of who/what changed it), reassign it
// immediately. Not pretty, but it doesn't depend on correctly
// understanding/guessing what Next's internals are doing.
//
// IMPORTANT: observes document.head directly (NOT the <title> tag
// itself) — attaching the observer to the specific <title> tag at effect
// time was tried, and it worked on a full page load (hard navigation) but
// did NOT work on a client-side navigation (Link/router.push) to another
// route: the Next.js App Router replaces the old <title> node entirely
// with a NEW node for the new route instead of editing the text in place,
// leaving the observer (attached to the old node, now removed from the
// DOM) silently receiving no more events. document.head is a stable node
// that's never replaced, so an observer attached there (subtree: true)
// still catches every change inside it, even when <title> is swapped out
// as a whole node.
//
// An empty/undefined `title` keeps the current tab name as-is — used for
// pages that need to wait for data (e.g. a document's name) to load
// before they have a real title.
export function useDocumentTitle(title: string | undefined | null): void {
  useEffect(() => {
    if (!title) return;

    document.title = title;

    const observer = new MutationObserver(() => {
      if (document.title !== title) {
        document.title = title;
      }
    });
    observer.observe(document.head, {
      childList: true,
      characterData: true,
      subtree: true,
    });

    return () => observer.disconnect();
  }, [title]);
}
