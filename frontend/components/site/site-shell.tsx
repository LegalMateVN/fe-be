"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { ChatWidget } from "@/components/chat-widget";
import { ChatDock } from "@/components/messenger/chat-dock";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { ownAreaPathFor } from "@/lib/portal";
import { useAuthStore } from "@/store/auth-store";

// The frame of every public page. /assistant shares the header so it reads
// as part of the same site, but is an app screen: exactly one viewport
// tall (the chat scrolls inside), no footer, and no floating widget —
// it's the full version of that widget.
//
// The public site is for guests and clients only (phase2-data-model.md §2):
// a signed-in lawyer or admin is sent to their own area and never sees it.
export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const role = useAuthStore((state) => state.user?.role);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const otherPortal = hasHydrated && role && role !== "user" ? role : null;

  useEffect(() => {
    if (otherPortal) router.replace(ownAreaPathFor(otherPortal, pathname));
  }, [otherPortal, pathname, router]);

  if (otherPortal) return null;
  // Screens that are an app, not a document: exactly one viewport tall,
  // scrolling inside, no footer. /assistant is the full AI chat; /messages
  // is the messenger.
  const isAppScreen =
    pathname.startsWith("/assistant") || pathname.startsWith("/messages");

  if (isAppScreen) {
    return (
      <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
        <SiteHeader compact />
        <main className="min-h-0 flex-1">{children}</main>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      <ChatWidget />
      {/* Not on the app screens above: /messages is this dock full size,
          and /assistant is the AI widget full size. */}
      <ChatDock />
    </div>
  );
}
