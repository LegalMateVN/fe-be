"use client";

import { usePathname } from "next/navigation";

import { ChatWidget } from "@/components/chat-widget";
import { ComingSoonDialog } from "@/components/site/coming-soon-dialog";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

// The frame of every public page. /assistant shares the header so it reads
// as part of the same site, but is an app screen: exactly one viewport
// tall (the chat scrolls inside), no footer, and no floating widget —
// it's the full version of that widget.
export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAssistant = pathname.startsWith("/assistant");

  if (isAssistant) {
    return (
      <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
        <SiteHeader compact />
        <main className="min-h-0 flex-1">{children}</main>
        <ComingSoonDialog />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      <ChatWidget />
      <ComingSoonDialog />
    </div>
  );
}
