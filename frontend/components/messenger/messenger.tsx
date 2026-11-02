"use client";

import { ArrowLeft, CalendarClock, Info, MessageSquare } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { ChatPanel } from "@/components/consultation/chat-panel";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { logStoreError } from "@/lib/api-error";
import { formatDateTime } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import * as conversationService from "@/services/conversation.service";
import { useRealtimeStore } from "@/store/realtime-store";
import type { ChatRoom } from "@/types/conversation";
import { MessengerThreads } from "./messenger-threads";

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
            <ChatPanel key={activeSlug} conversationSlug={activeSlug} fill />
          </>
        ) : (
          <p className="m-auto flex flex-col items-center gap-2 text-sm text-muted-foreground">
            <MessageSquare className="size-6" />
            {t("chat.pickAThread")}
          </p>
        )}
      </div>

      {activeSlug ? (
        <ThreadDetails
          conversationSlug={activeSlug}
          consultationBasePath={consultationBasePath}
        />
      ) : null}
    </div>
  );
}

// The right column: who this is, and the consultation it belongs to.
// Deliberately read-only — everything you can do lives in the thread or on
// the consultation itself.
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

  const load = useCallback(async () => {
    try {
      setRoom(await conversationService.getChatRoom(conversationSlug));
    } catch (error) {
      logStoreError("chat details", error);
    }
  }, [conversationSlug]);

  useEffect(() => {
    queueMicrotask(load);
  }, [load, syncTick]);

  if (!room) return null;
  const name = room.otherParty.isDeleted
    ? t("consultation.deletedAccount")
    : (room.otherParty.name ?? "");

  return (
    <aside className="hidden w-72 shrink-0 overflow-y-auto border-l p-5 xl:block">
      <div className="flex flex-col items-center text-center">
        <Avatar className="size-20">
          {room.otherParty.avatarUrl ? (
            <AvatarImage src={room.otherParty.avatarUrl} alt={name} />
          ) : null}
          <AvatarFallback className="text-xl">
            {name.charAt(0) || "?"}
          </AvatarFallback>
        </Avatar>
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
    </aside>
  );
}
