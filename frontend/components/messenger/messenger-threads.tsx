"use client";

import { Loader2, MessageSquare, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/hooks/use-translation";
import { logStoreError } from "@/lib/api-error";
import type { TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import * as conversationService from "@/services/conversation.service";
import { useRealtimeStore } from "@/store/realtime-store";
import type { ChatThread } from "@/types/conversation";

// How long ago, in the few words a chat list has room for.
function shortAgo(
  iso: string,
  t: (key: TranslationKey) => string,
): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return t("chat.justNow");
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} giờ`;
  return `${Math.round(hours / 24)} ngày`;
}

// The left column: every thread of the person looking, newest spoken
// first, with the search box a long list needs. Refetched whenever
// realtime says something may have changed (a hint, a reconnect, the poll
// timer), the same as everywhere else.
export function MessengerThreads({
  activeSlug,
  roomHref,
  onPick,
  className,
}: {
  activeSlug: string | null;
  roomHref: (slug: string) => string;
  // The dock opens a thread in place instead of navigating.
  onPick?: (slug: string) => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const syncTick = useRealtimeStore((state) => state.syncTick);
  // Threads the reader has just opened: their dot is already gone, before
  // this fetch could possibly know (see the store's readThreads).
  const readThreads = useRealtimeStore((state) => state.readThreads);
  const [threads, setThreads] = useState<ChatThread[] | null>(null);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      const fetched = await conversationService.getMyConversations();
      setThreads(fetched);
      // This is the fetch the optimistic dots were waiting for: hand each
      // thread's real count back, and the ones the server has caught up
      // on stop being hidden.
      const settle = useRealtimeStore.getState().settleThreadRead;
      for (const thread of fetched) {
        settle(thread.conversationSlug, thread.unreadCount);
      }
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

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle || !threads) return threads ?? [];
    return threads.filter((thread) =>
      (thread.otherParty.name ?? "").toLowerCase().includes(needle),
    );
  }, [threads, query]);

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="p-3">
        <div className="relative">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("chat.searchPeople")}
            className="pl-8"
            data-testid="messenger-search"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {threads === null ? (
          <div className="flex justify-center py-10">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        ) : shown.length === 0 ? (
          <p className="flex flex-col items-center gap-2 px-3 py-10 text-center text-sm text-muted-foreground">
            <MessageSquare className="size-5" />
            {t(threads.length === 0 ? "chat.inboxEmpty" : "chat.noSearchResults")}
          </p>
        ) : (
          <ul className="space-y-0.5" data-testid="messenger-threads">
            {shown.map((thread) => {
              const name = thread.otherParty.isDeleted
                ? t("consultation.deletedAccount")
                : (thread.otherParty.name ?? "");
              const active = thread.conversationSlug === activeSlug;
              const unread =
                thread.unreadCount > 0 &&
                !(thread.conversationSlug in readThreads);
              const row = (
                <>
                  <Avatar className="size-10 shrink-0">
                    {thread.otherParty.avatarUrl ? (
                      <AvatarImage src={thread.otherParty.avatarUrl} alt={name} />
                    ) : null}
                    <AvatarFallback>{name.charAt(0) || "?"}</AvatarFallback>
                  </Avatar>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span
                        className={cn(
                          "truncate text-sm",
                          unread ? "font-semibold" : "font-medium",
                        )}
                      >
                        {name}
                      </span>
                      {thread.lastMessage ? (
                        <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                          {shortAgo(thread.lastMessage.createdAt, t)}
                        </span>
                      ) : null}
                    </span>
                    <span
                      className={cn(
                        "mt-0.5 block truncate text-xs",
                        unread
                          ? "font-medium text-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      {thread.lastMessage
                        ? `${thread.lastMessage.mine ? t("chat.youPrefix") : ""}${thread.lastMessage.content}`
                        : t("chat.noMessagesYet")}
                    </span>
                  </span>
                  {unread ? (
                    <span
                      data-testid="conversation-unread"
                      className="size-2.5 shrink-0 rounded-full bg-primary"
                    />
                  ) : null}
                </>
              );
              const classes = cn(
                "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                active ? "bg-primary/10" : "hover:bg-muted",
              );
              return (
                <li key={thread.conversationSlug} data-testid="conversation-row">
                  {onPick ? (
                    <button
                      type="button"
                      className={classes}
                      onClick={() => onPick(thread.conversationSlug)}
                    >
                      {row}
                    </button>
                  ) : (
                    <Link
                      href={roomHref(thread.conversationSlug)}
                      className={classes}
                    >
                      {row}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
