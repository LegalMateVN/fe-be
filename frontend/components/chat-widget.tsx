"use client";

import { BotMessageSquare, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { BrandMark } from "@/components/brand-mark";
import ChatInterface from "@/components/chat-interface";
import { Button, buttonVariants } from "@/components/ui/button";
import { useFloatingCorner } from "@/hooks/use-floating-corner";
import { useTranslation } from "@/hooks/use-translation";
import { followsInPageLink } from "@/lib/in-page-link";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import { useChatWidgetStore } from "@/store/chat-widget-store";

// The floating AI assistant on public pages: a launcher button in the
// bottom-right corner that opens a small panel running the full
// ChatInterface (variant="widget"); its expand button moves the same
// conversation to /assistant. The panel unmounts when closed — all chat
// state lives in chat-store, so nothing is lost, the same way
// ChatInterface already remounts on every /assistant route change.
//
// For guests (who get a login prompt — the chat API needs a JWT) and
// clients it lives in SiteShell. The lawyer portal and the admin area mount
// their own, `basePath` being their full page; the admin area's expand
// button opens the assistant over its whole content area instead
// (`onExpand`, components/assistant-overlay.tsx).
const OPENED_FROM_CHAT_SELECTOR = [
  "[data-base-ui-inert]",
  '[data-slot="dropdown-menu-content"]',
  '[data-slot="dropdown-menu-sub-content"]',
  '[data-slot="select-content"]',
  '[data-slot="dialog-content"]',
  '[data-slot="dialog-overlay"]',
  '[data-slot="alert-dialog-content"]',
  '[data-slot="alert-dialog-overlay"]',
].join(",");

export function ChatWidget({
  basePath,
  onExpand,
  persistent = false,
}: {
  basePath?: string;
  onExpand?: () => void;
  // The lawyer portal and the admin area: a work tool used beside their
  // pages, so a press outside the panel (the menu, the page) leaves it
  // open, like a link inside it does; it closes with its own button or
  // the launcher (staff-ai-assistant.md §8).
  persistent?: boolean;
} = {}) {
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const isOpen = useChatWidgetStore((state) => state.isOpen);
  // The portals' overlay covers this corner, composer included.
  const isExpanded = useChatWidgetStore((state) => state.isExpanded);
  const sessionSlug = useChatWidgetStore((state) => state.sessionSlug);
  const mountKey = useChatWidgetStore((state) => state.mountKey);
  const toggle = useChatWidgetStore((state) => state.toggle);
  const close = useChatWidgetStore((state) => state.close);
  const { t } = useTranslation();
  const panelRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  // The launcher can be dragged off whatever it covers.
  const dragProps = useFloatingCorner();

  // A press anywhere outside the panel minimizes it (the press still
  // reaches whatever was under it). Exceptions: the launcher (it toggles
  // on its own), and menus/dialogs the chat opened, which are portaled to
  // <body> — including base-ui's invisible backdrop behind an open menu
  // (data-base-ui-inert), where the press should only close that menu.
  useEffect(() => {
    if (!isOpen || persistent) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (
        panelRef.current?.contains(target) ||
        launcherRef.current?.contains(target) ||
        target.closest(OPENED_FROM_CHAT_SELECTOR)
      ) {
        return;
      }
      close();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen, persistent, close]);

  if (!hasHydrated || isExpanded) return null;

  return (
    <>
      {isOpen && (
        <div
          ref={panelRef}
          // On a phone the panel covers the page: following a link out of
          // it (a card, a link in an answer) minimizes it, so the page it
          // opens is seen. Beside the page it stays open.
          onClick={(event) => {
            if (window.innerWidth < 640 && followsInPageLink(event)) close();
          }}
          role="dialog"
          aria-label={t("chatWidget.guestTitle")}
          // Beside the launchers, on the same bottom edge as the messages
          // dock's window — the two panels share one seat.
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-background animate-in fade-in slide-in-from-bottom-4 duration-200 sm:inset-auto sm:right-23 sm:bottom-6 sm:h-[min(720px,calc(100dvh-4rem))] sm:w-[440px] sm:rounded-2xl sm:border sm:border-border sm:shadow-2xl"
        >
          {user ? (
            <ChatInterface
              key={mountKey}
              variant="widget"
              basePath={basePath}
              onExpand={onExpand}
              routeSessionId={sessionSlug}
            />
          ) : (
            <GuestPanel onClose={close} />
          )}
        </div>
      )}

      {/* On phones the open panel is full screen with its own close button,
          so the launcher only shows while it's closed. */}
      <Button
        ref={launcherRef}
        type="button"
        {...dragProps}
        data-testid="chat-widget-launcher"
        onClick={toggle}
        aria-expanded={isOpen}
        aria-label={isOpen ? t("chatWidget.close") : t("chatWidget.open")}
        title={`${isOpen ? t("chatWidget.close") : t("chatWidget.open")} · ${t("floatingCorner.dragHint")}`}
        className={cn(
          "fixed right-4 bottom-4 z-50 size-14 rounded-full shadow-lg sm:right-6 sm:bottom-6",
          "hover:bg-primary/90 [&_svg:not([class*='size-'])]:size-6",
          isOpen && "hidden sm:inline-flex",
        )}
      >
        {isOpen ? <X /> : <BotMessageSquare />}
        {!isOpen && (
          <span className="absolute -top-0.5 -right-0.5 flex size-3.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
            <span className="relative inline-flex size-3.5 rounded-full border-2 border-background bg-emerald-500" />
          </span>
        )}
      </Button>
    </>
  );
}

function GuestPanel({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();

  return (
    <>
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-4">
        <BrandMark size={28} />
        <span className="font-bold">LegalMateVN AI</span>
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto text-muted-foreground"
          onClick={onClose}
          aria-label={t("chatWidget.close")}
        >
          <X className="size-5" />
        </Button>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10">
          <BotMessageSquare className="size-8 text-primary" />
        </div>
        <div className="space-y-2">
          <h2 className="text-lg font-semibold">{t("chatWidget.guestTitle")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("chatWidget.guestDescription")}
          </p>
        </div>
        <div className="flex w-full flex-col gap-2">
          <Link
            href="/login"
            className={cn(buttonVariants({ size: "lg", className: "h-10" }))}
          >
            {t("common.loginWord")}
          </Link>
          <Link
            href="/register"
            className={cn(buttonVariants({
              variant: "outline",
              size: "lg",
              className: "h-10",
            }))}
          >
            {t("chatWidget.guestRegister")}
          </Link>
        </div>
      </div>
    </>
  );
}
