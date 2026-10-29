"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/store/auth-store";
import { useRealtimeStore } from "@/store/realtime-store";
import { logStoreError } from "@/lib/api-error";

// Connects this tab to realtime while someone is logged in as a client or
// a lawyer (phase2-data-model.md §4, realtime). Admins have no chat.
//
// Mounted once in the root layout: the connection belongs to the tab, not
// to a screen, so moving between pages neither drops it nor opens a
// second one.
export function RealtimeEffect() {
  const role = useAuthStore((state) => state.user?.role);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const start = useRealtimeStore((state) => state.start);
  const stop = useRealtimeStore((state) => state.stop);

  useEffect(() => {
    if (!hasHydrated) return;
    if (role !== "user" && role !== "lawyer") {
      void stop();
      return;
    }
    void start().catch((error) => logStoreError("realtime start", error));

    // Tell the backend the tab is gone, so its hints stop being routed
    // here and the lawyer's presence can lapse. pagehide fires where
    // unload does not (mobile Safari), and the keepalive request survives
    // the page going away.
    const goodbye = () => {
      void stop();
    };
    window.addEventListener("pagehide", goodbye);
    return () => window.removeEventListener("pagehide", goodbye);
  }, [hasHydrated, role, start, stop]);

  return null;
}
