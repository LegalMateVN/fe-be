"use client";

import { Sparkles } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import ChatInterface from "@/components/chat-interface";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { useTranslation } from "@/hooks/use-translation";
import { followsInPageLink } from "@/lib/in-page-link";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import { useChatWidgetStore } from "@/store/chat-widget-store";

// The admin area's ways into the AI assistant (staff-ai-assistant.md §8),
// besides the round bubble in the corner (components/chat-widget.tsx) for
// a quick question beside the page:
//
// - a header button, which slides the assistant over the whole content
//   area — the header and the menu stay, the page underneath stays as it
//   was (filters, scroll), and closing it is going back to that page;
// - the bubble panel's expand button, which does the same with the
//   conversation it shows.
//
// All of them run the same ChatInterface on chat-widget-store, so they
// share their conversations with each other and with the full page
// (`basePath`, still there for links to it).

function isToggleShortcut(event: KeyboardEvent): boolean {
  return (
    (event.ctrlKey || event.metaKey) &&
    !event.shiftKey &&
    !event.altKey &&
    event.key.toLowerCase() === "j"
  );
}

// The header button, with Ctrl+J / ⌘J doing the same while it is mounted.
export function AssistantButton() {
  const { t } = useTranslation();
  const isExpanded = useChatWidgetStore((state) => state.isExpanded);
  const toggleExpanded = useChatWidgetStore((state) => state.toggleExpanded);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isToggleShortcut(event)) return;
      // Ctrl+J is also the browser's downloads page.
      event.preventDefault();
      toggleExpanded();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleExpanded]);

  return (
    <Button
      type="button"
      variant={isExpanded ? "secondary" : "ghost"}
      onClick={toggleExpanded}
      aria-expanded={isExpanded}
      title={t("staffAssistant.shortcutHint")}
      data-testid="assistant-button"
      className="gap-1.5 px-2.5 font-medium sm:px-3"
    >
      <Sparkles className="text-primary" />
      {/* The name stays when the label is hidden on a phone. */}
      <span className="sr-only sm:not-sr-only">{t("site.navAssistant")}</span>
    </Button>
  );
}

// Mounted in the admin layout's SidebarProvider. Fixed under the header (h-14)
// and right of the menu while the menu is open beside the page; over the
// stacking context it creates (transform-gpu), the source viewer
// ChatInterface opens on the right stays inside it.
export function AssistantOverlay({ basePath }: { basePath: string }) {
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const isExpanded = useChatWidgetStore((state) => state.isExpanded);
  const sessionSlug = useChatWidgetStore((state) => state.sessionSlug);
  const collapse = useChatWidgetStore((state) => state.collapse);
  const { open: menuOpen, isMobile } = useSidebar();
  const pathname = usePathname();
  const shownOn = useRef(pathname);

  // It covers the page, so whatever opens another one — the menu, a
  // notification, a link in an answer — closes it to show that page.
  useEffect(() => {
    if (pathname !== shownOn.current) collapse();
    shownOn.current = pathname;
  }, [pathname, collapse]);

  if (!user || !isExpanded) return null;

  return (
    <section
      // Also a link to the same page with other filters (?tab=overdue),
      // which leaves the path as it was.
      onClick={(event) => {
        if (followsInPageLink(event)) collapse();
      }}
      aria-label={t("site.navAssistant")}
      data-testid="assistant-overlay"
      className={cn(
        "fixed top-14 right-0 bottom-0 left-0 z-30 transform-gpu bg-background",
        "animate-in slide-in-from-right duration-300 ease-out",
        !isMobile && menuOpen && "md:left-(--sidebar-width)",
      )}
    >
      <ChatInterface
        variant="overlay"
        basePath={basePath}
        routeSessionId={sessionSlug}
      />
    </section>
  );
}
