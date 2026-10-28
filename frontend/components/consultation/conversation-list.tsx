"use client";

import { Loader2, MessageSquare } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useTranslation } from "@/hooks/use-translation";
import { logStoreError } from "@/lib/api-error";
import { formatDateTime } from "@/lib/lawyer";
import * as conversationService from "@/services/conversation.service";
import { useRealtimeStore } from "@/store/realtime-store";
import type { ChatThread } from "@/types/conversation";

// Every thread of the person looking, newest spoken first
// (phase2-data-model.md §3.2). Refetched whenever realtime says something
// may have changed — a hint, a reconnect, or the poll timer.
export function ConversationList({ roomHref }: { roomHref: (slug: string) => string }) {
  const { t, locale } = useTranslation();
  const syncTick = useRealtimeStore((state) => state.syncTick);
  const [threads, setThreads] = useState<ChatThread[] | null>(null);

  const load = useCallback(async () => {
    try {
      setThreads(await conversationService.getMyConversations());
    } catch (error) {
      logStoreError("conversations", error);
      setThreads([]);
    }
  }, []);

  // queueMicrotask, not a direct call: setting state straight from an
  // effect body cascades renders (the same pattern as the other pages).
  useEffect(() => {
    queueMicrotask(load);
  }, [load, syncTick]);

  if (threads === null) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin text-primary" />
      </div>
    );
  }
  if (threads.length === 0) {
    return (
      <p className="flex flex-col items-center gap-2 py-16 text-sm text-muted-foreground">
        <MessageSquare className="size-6" />
        {t("chat.inboxEmpty")}
      </p>
    );
  }

  return (
    <ul className="divide-y rounded-lg border bg-card">
      {threads.map((thread) => {
        const name = thread.otherParty.isDeleted
          ? t("consultation.deletedAccount")
          : (thread.otherParty.name ?? "");
        return (
          <li key={thread.conversationSlug}>
            <Link
              href={roomHref(thread.conversationSlug)}
              className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50"
              data-testid="conversation-row"
            >
              <Avatar className="size-10">
                {thread.otherParty.avatarUrl ? (
                  <AvatarImage src={thread.otherParty.avatarUrl} alt={name} />
                ) : null}
                <AvatarFallback>{name.charAt(0) || "?"}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {thread.lastMessage
                    ? `${thread.lastMessage.mine ? t("chat.youPrefix") : ""}${thread.lastMessage.content}`
                    : t("chat.empty")}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                {thread.lastMessage ? (
                  <span className="text-xs text-muted-foreground">
                    {formatDateTime(thread.lastMessage.createdAt, locale)}
                  </span>
                ) : null}
                {thread.unreadCount > 0 ? (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">
                    {thread.unreadCount}
                  </span>
                ) : null}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
