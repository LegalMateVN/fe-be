"use client";

import { ArrowLeft, ChevronDown, Maximize2, MessageSquare, X } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

import { ChatPanel } from "@/components/consultation/chat-panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { useFloatingCorner } from "@/hooks/use-floating-corner";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import { useChatDockStore } from "@/store/chat-dock-store";
import { useChatWidgetStore } from "@/store/chat-widget-store";
import { selectUnreadMessages, useRealtimeStore } from "@/store/realtime-store";
import { MessengerThreads } from "./messenger-threads";

// The messages dock: a round launcher in the bottom-right corner of every
// page with the unread count on it, opening a small window that holds the
// same thread list and the same room as /messages — list, pick someone,
// write. Minimize, close, or send it to the full page.
//
// Mounted by the frames that have other pages (SiteShell, the lawyer
// portal's layout), never on the messages screen itself: that screen is
// the big version of this.
//
// Both portals get it; `basePath` follows the role, the same way the
// messenger's two pages differ only by that.
export function ChatDock() {
  const { t } = useTranslation();
  const role = useAuthStore((state) => state.user?.role);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const unread = useRealtimeStore(selectUnreadMessages);
  const isOpen = useChatDockStore((state) => state.isOpen);
  const activeSlug = useChatDockStore((state) => state.activeSlug);
  const toggle = useChatDockStore((state) => state.toggle);
  const openThread = useChatDockStore((state) => state.openThread);
  const minimize = useChatDockStore((state) => state.minimize);
  const close = useChatDockStore((state) => state.close);
  const back = useChatDockStore((state) => state.back);
  // The AI assistant's panel opens in the same corner and is wider than
  // this window, so it would cover it. Whichever was asked for last wins.
  const assistantOpen = useChatWidgetStore((state) => state.isOpen);
  const closeAssistant = useChatWidgetStore((state) => state.close);
  // Dragged together with the AI launcher it stands on.
  const dragProps = useFloatingCorner();

  useEffect(() => {
    if (assistantOpen) minimize();
  }, [assistantOpen, minimize]);

  // And the other way round: the lawyer portal's assistant panel stays
  // open when the page is pressed (ChatWidget `persistent`), so opening
  // this is what closes it.
  useEffect(() => {
    if (isOpen) closeAssistant();
  }, [isOpen, closeAssistant]);

  if (!hasHydrated) return null;
  // Clients and lawyers have conversations; admins and guests have none
  // (the same rule as RealtimeEffect).
  if (role !== "user" && role !== "lawyer") return null;

  const basePath = role === "lawyer" ? "/lawyer/messages" : "/messages";
  const fullPageHref = activeSlug ? `${basePath}/${activeSlug}` : basePath;

  return (
    <>
      {isOpen ? (
        <div
          data-testid="chat-dock"
          role="dialog"
          aria-label={t("chat.inboxTitle")}
          className={cn(
            // A phone has no room for a window beside the page, so there
            // it is a sheet over the whole screen.
            "fixed inset-0 z-50 flex flex-col overflow-hidden bg-background",
            "animate-in fade-in slide-in-from-bottom-4 duration-200",
            // Beside the launchers rather than on top of them: they stay
            // reachable while the window is open, and the window stands
            // on the same bottom edge they do.
            "sm:inset-auto sm:right-23 sm:bottom-6 sm:w-[340px]",
            "sm:h-[min(460px,calc(100dvh-4rem))]",
            "sm:rounded-2xl sm:border sm:border-border sm:shadow-2xl",
          )}
        >
          <div className="flex h-10 shrink-0 items-center gap-1 border-b px-1.5">
            {activeSlug ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7"
                onClick={back}
                aria-label={t("chat.backToInbox")}
                title={t("chat.backToInbox")}
                data-testid="chat-dock-back"
              >
                <ArrowLeft className="size-4" />
              </Button>
            ) : (
              <span className="px-2 text-sm font-semibold">
                {t("chat.inboxTitle")}
              </span>
            )}
            <span className="ml-auto flex items-center">
              <Link
                href={fullPageHref}
                onClick={minimize}
                aria-label={t("chat.dockExpand")}
                title={t("chat.dockExpand")}
                data-testid="chat-dock-expand"
                // cn, not buttonVariants' own className: the variant
                // brings its own display class, and only tailwind-merge
                // lets "hidden" beat it.
                className={cn(
                  buttonVariants({ variant: "ghost", size: "icon" }),
                  // On a phone this sheet already fills the screen.
                  "hidden size-7 sm:inline-flex",
                )}
              >
                <Maximize2 className="size-4" />
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="hidden size-7 sm:inline-flex"
                onClick={minimize}
                aria-label={t("chat.dockMinimize")}
                title={t("chat.dockMinimize")}
                data-testid="chat-dock-minimize"
              >
                <ChevronDown className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7"
                onClick={close}
                aria-label={t("chat.dockClose")}
                title={t("chat.dockClose")}
                data-testid="chat-dock-close"
              >
                <X className="size-4" />
              </Button>
            </span>
          </div>

          {activeSlug ? (
            // Keyed, like the messenger's middle column: a different
            // thread is a different room, not the same one with new
            // props.
            <div className="min-h-0 flex-1">
              <ChatPanel key={activeSlug} conversationSlug={activeSlug} fill />
            </div>
          ) : (
            <MessengerThreads
              activeSlug={null}
              roomHref={(slug) => `${basePath}/${slug}`}
              onPick={openThread}
              className="min-h-0 flex-1"
            />
          )}
        </div>
      ) : null}

      <Button
        type="button"
        {...dragProps}
        onClick={toggle}
        aria-expanded={isOpen}
        aria-label={isOpen ? t("chat.dockMinimize") : t("chat.dockOpen")}
        title={`${isOpen ? t("chat.dockMinimize") : t("chat.dockOpen")} · ${t("floatingCorner.dragHint")}`}
        data-testid="chat-dock-launcher"
        className={cn(
          "fixed right-4 z-50 size-14 rounded-full shadow-lg sm:right-6",
          "hover:bg-primary/90 [&_svg:not([class*='size-'])]:size-6",
          // Above the AI assistant's launcher — both the client's pages
          // and the lawyer portal carry one — so the two stack instead of
          // sitting on top of each other.
          "bottom-[5.25rem] sm:bottom-[5.75rem]",
          // The open sheet fills a phone's screen and has its own close
          // button. So does the AI assistant's, and this would sit on its
          // send button.
          (isOpen || assistantOpen) && "hidden sm:inline-flex",
        )}
      >
        <MessageSquare />
        {unread > 0 ? (
          <span
            data-testid="chat-dock-unread"
            className="absolute -top-0.5 -right-0.5 flex min-w-5 items-center justify-center rounded-full border-2 border-background bg-destructive px-1 text-[11px] leading-4 font-bold text-white"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </Button>
    </>
  );
}
