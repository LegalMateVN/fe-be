"use client";

import {
  ArrowLeft,
  CalendarClock,
  ChevronDown,
  FileText,
  Info,
  Link as LinkIcon,
  MessageSquare,
  Paperclip,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ChatPanel } from "@/components/consultation/chat-panel";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AvatarZoom } from "@/components/ui/avatar-zoom";
import { Button, buttonVariants } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { logStoreError } from "@/lib/api-error";
import { formatDateTime } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import * as conversationService from "@/services/conversation.service";
import { useRealtimeStore } from "@/store/realtime-store";
import type { ChatMessage, ChatRoom } from "@/types/conversation";
import { MessengerThreads } from "./messenger-threads";

// Whether the details column is wanted, remembered so the choice outlives
// the page. Nothing below `xl` has the width for it either way (the aside
// keeps its own `hidden xl:block`), so this only decides what happens on
// a screen wide enough to ask.
const DETAILS_STORAGE_KEY = "messenger.details";

// The messages screen: threads on the left, the open one in the middle,
// what it is about on the right — one screen tall, each column scrolling
// on its own.
//
// Both portals render this; `basePath` is all that differs, because the
// thread already knows which side the viewer is on (§3.2).
export function Messenger({
  basePath,
  consultationBasePath,
  activeSlug,
  className,
}: {
  basePath: string;
  // Where "open the consultation" goes, which differs per portal.
  consultationBasePath: string;
  activeSlug: string | null;
  className?: string;
}) {
  const { t } = useTranslation();
  // Lazily initialized from localStorage, like the AI chat's source
  // panel: open unless this reader has closed it before.
  const [showDetails, setShowDetails] = useState(() => {
    if (typeof window === "undefined") return true;
    try {
      return window.localStorage.getItem(DETAILS_STORAGE_KEY) !== "0";
    } catch {
      // Blocked storage (private browsing) only costs us the memory of
      // the choice, so fall back to showing the column.
      return true;
    }
  });

  const toggleDetails = () => {
    setShowDetails((shown) => {
      const next = !shown;
      try {
        window.localStorage.setItem(DETAILS_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // See above: the column still toggles, it just won't be
        // remembered next time.
      }
      return next;
    });
  };

  return (
    <div
      data-testid="messenger"
      className={cn("flex min-h-0 overflow-hidden bg-background", className)}
    >
      {/* On a phone there is room for one column: the list, or the thread
          with a way back to it. */}
      <aside
        className={cn(
          "w-full shrink-0 border-r md:w-80 lg:w-96",
          activeSlug ? "hidden md:flex md:flex-col" : "flex flex-col",
        )}
      >
        <header className="flex h-14 items-center px-4 text-lg font-semibold">
          {t("chat.inboxTitle")}
        </header>
        <MessengerThreads
          activeSlug={activeSlug}
          roomHref={(slug) => `${basePath}/${slug}`}
          className="flex-1 border-t"
        />
      </aside>

      <div
        className={cn(
          "min-w-0 flex-1 flex-col",
          activeSlug ? "flex" : "hidden md:flex",
        )}
      >
        {activeSlug ? (
          <>
            <div className="flex items-center gap-2 border-b px-2 py-2 md:hidden">
              <Link
                href={basePath}
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                <ArrowLeft className="size-4" />
                {t("chat.backToInbox")}
              </Link>
            </div>
            <ChatPanel
              key={activeSlug}
              conversationSlug={activeSlug}
              fill
              headerAction={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={toggleDetails}
                  aria-pressed={showDetails}
                  aria-label={t("chat.detailsToggle")}
                  title={t("chat.detailsToggle")}
                  // The column itself only exists from xl up, so the
                  // button that hides it has nothing to do below that.
                  className="hidden xl:inline-flex"
                  data-testid="messenger-details-toggle"
                >
                  <Info className="size-4" />
                </Button>
              }
            />
          </>
        ) : (
          <p className="m-auto flex flex-col items-center gap-2 text-sm text-muted-foreground">
            <MessageSquare className="size-6" />
            {t("chat.pickAThread")}
          </p>
        )}
      </div>

      {activeSlug && showDetails ? (
        <ThreadDetails
          conversationSlug={activeSlug}
          consultationBasePath={consultationBasePath}
        />
      ) : null}
    </div>
  );
}

// The right column, the way a chat app does it: who this is, what the
// conversation is about, and what has been shared in it — files and the
// links people pasted, newest first. Read-only: everything you can DO
// lives in the thread or on the consultation.
function ThreadDetails({
  conversationSlug,
  consultationBasePath,
}: {
  conversationSlug: string;
  consultationBasePath: string;
}) {
  const { t, locale } = useTranslation();
  const syncTick = useRealtimeStore((state) => state.syncTick);
  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [open, setOpen] = useState<"files" | "links" | null>(null);

  const load = useCallback(async () => {
    try {
      const [loadedRoom, page] = await Promise.all([
        conversationService.getChatRoom(conversationSlug),
        // Enough to fill the panels without a second endpoint; older
        // files stay reachable by scrolling the thread itself.
        conversationService.getMessages(conversationSlug, { limit: 100 }),
      ]);
      setRoom(loadedRoom);
      setMessages(page.messages);
    } catch (error) {
      logStoreError("chat details", error);
    }
  }, [conversationSlug]);

  useEffect(() => {
    queueMicrotask(load);
  }, [load, syncTick]);

  // Newest first, which is how getMessages already returns them.
  const files = useMemo(
    () => messages.flatMap((message) => message.attachments ?? []),
    [messages],
  );
  const links = useMemo(() => {
    const found: { url: string; id: string }[] = [];
    for (const message of messages) {
      for (const match of message.content.matchAll(/https?:\/\/\S+/g)) {
        found.push({ url: match[0], id: `${message.id}-${found.length}` });
      }
    }
    return found;
  }, [messages]);

  if (!room) return null;
  const name = room.otherParty.isDeleted
    ? t("consultation.deletedAccount")
    : (room.otherParty.name ?? "");

  return (
    <aside
      data-testid="thread-details"
      className="hidden w-80 shrink-0 overflow-y-auto border-l p-5 xl:block"
    >
      <div className="flex flex-col items-center text-center">
        <AvatarZoom src={room.otherParty.avatarUrl} name={name}>
          <Avatar className="size-20">
            {room.otherParty.avatarUrl ? (
              <AvatarImage src={room.otherParty.avatarUrl} alt={name} />
            ) : null}
            <AvatarFallback className="text-xl">
              {name.charAt(0) || "?"}
            </AvatarFallback>
          </Avatar>
        </AvatarZoom>
        <p className="mt-3 font-semibold">{name}</p>
        {!room.otherParty.isActive && !room.otherParty.isDeleted ? (
          <p className="mt-1 text-xs text-muted-foreground">
            {t("chat.blockedInactive")}
          </p>
        ) : null}
      </div>

      <div className="mt-6 space-y-3 text-sm">
        <p className="flex items-center gap-2 font-medium">
          <Info className="size-4" />
          {t("chat.detailsConsultation")}
        </p>
        {room.activeConsultation ? (
          <div className="space-y-2 rounded-xl bg-muted/60 p-3">
            <p className="font-medium">{room.activeConsultation.serviceName}</p>
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <CalendarClock className="mt-0.5 size-3.5 shrink-0" />
              {formatDateTime(room.activeConsultation.startAt, locale)}
            </p>
            <Link
              href={`${consultationBasePath}/${room.activeConsultation.slug}`}
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: "w-full",
              })}
            >
              {t("chat.openConsultation")}
            </Link>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {t("chat.detailsNoConsultation")}
          </p>
        )}
      </div>

      <Section
        icon={<Paperclip className="size-4" />}
        label={`${t("chat.detailsFiles")} (${files.length})`}
        open={open === "files"}
        onToggle={() => setOpen(open === "files" ? null : "files")}
        emptyLabel={t("chat.detailsNoFiles")}
        count={files.length}
      >
        <div className="grid grid-cols-3 gap-2">
          {files.map((file) => (
            <a
              key={file.url}
              href={file.url}
              target="_blank"
              rel="noreferrer"
              title={file.fileName}
              className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border bg-muted/40"
            >
              {file.mimeType.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={file.url}
                  alt={file.fileName}
                  className="size-full object-cover"
                />
              ) : (
                <FileText className="size-5 text-muted-foreground" />
              )}
            </a>
          ))}
        </div>
      </Section>

      <Section
        icon={<LinkIcon className="size-4" />}
        label={`${t("chat.detailsLinks")} (${links.length})`}
        open={open === "links"}
        onToggle={() => setOpen(open === "links" ? null : "links")}
        emptyLabel={t("chat.detailsNoLinks")}
        count={links.length}
      >
        <ul className="space-y-1.5">
          {links.map((link) => (
            <li key={link.id}>
              <a
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="block truncate text-xs text-primary hover:underline"
              >
                {link.url}
              </a>
            </li>
          ))}
        </ul>
      </Section>
    </aside>
  );
}

// One foldable block of the details column.
function Section({
  icon,
  label,
  open,
  onToggle,
  emptyLabel,
  count,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  open: boolean;
  onToggle: () => void;
  emptyLabel: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-4 border-t pt-4 text-sm">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-2 font-medium"
      >
        {icon}
        <span className="flex-1 text-left">{label}</span>
        <ChevronDown
          className={cn("size-4 transition-transform", open && "rotate-180")}
        />
      </button>
      {open ? (
        <div className="mt-3">
          {count === 0 ? (
            <p className="text-xs text-muted-foreground">{emptyLabel}</p>
          ) : (
            children
          )}
        </div>
      ) : null}
    </div>
  );
}
