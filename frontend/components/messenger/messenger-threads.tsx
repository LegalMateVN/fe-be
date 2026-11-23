"use client";

import { Loader2, MessageSquare, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/hooks/use-translation";
import { logStoreError } from "@/lib/api-error";
import type { TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import * as conversationService from "@/services/conversation.service";
import { useRealtimeStore } from "@/store/realtime-store";
import type { ChatThread, ChatThreadPage } from "@/types/conversation";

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

// Threads per page. The merge in `refresh` relies on it being the page
// size actually asked for.
const PAGE_SIZE = 20;
// How long typing must pause before the search goes to the server.
const SEARCH_DELAY_MS = 300;

// What the column holds: the threads loaded so far for one search, and
// where the next page starts.
interface LoadedThreads {
  search: string;
  threads: ChatThread[];
  nextCursor: string | null;
}

// A fresh first page laid over what is already loaded. Threads only ever
// move up (a new message), so anything loaded that is not on the fresh
// page still belongs below it, in the order it had, and the next page
// still starts where it did.
function mergeFirstPage(
  loaded: LoadedThreads,
  page: ChatThreadPage,
): LoadedThreads {
  const onPage = new Set(page.threads.map((thread) => thread.conversationSlug));
  return {
    ...loaded,
    threads: [
      ...page.threads,
      ...loaded.threads.filter((thread) => !onPage.has(thread.conversationSlug)),
    ],
  };
}

// The left column: the threads of the person looking, newest spoken
// first, a page at a time — the next one loads as the list is scrolled
// to its end, like the AI assistant's history. The search box asks the
// server, so it finds threads not loaded yet. The first page is refetched
// whenever realtime says something may have changed (a hint, a
// reconnect, the poll timer), the same as everywhere else.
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
  const [loaded, setLoaded] = useState<LoadedThreads | null>(null);
  const [query, setQuery] = useState("");
  // The search the list is for: the box's text once typing has paused.
  const [search, setSearch] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  // Answers that come back after the search changed are dropped.
  const searchRef = useRef(search);
  const loadingMoreRef = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLLIElement>(null);

  // This is the fetch the optimistic dots were waiting for: hand each
  // thread's real count back, and the ones the server has caught up on
  // stop being hidden.
  const settle = (threads: ChatThread[]) => {
    const settleThreadRead = useRealtimeStore.getState().settleThreadRead;
    for (const thread of threads) {
      settleThreadRead(thread.conversationSlug, thread.unreadCount);
    }
  };

  // The first page for the current search: a new search replaces the
  // list, a refresh of the same one keeps the pages scrolled to.
  const refresh = useCallback(async () => {
    const term = searchRef.current;
    try {
      const page = await conversationService.getConversationPage({
        limit: PAGE_SIZE,
        q: term || undefined,
      });
      if (term !== searchRef.current) return;
      settle(page.threads);
      setLoaded((current) =>
        current && current.search === term && current.threads.length > PAGE_SIZE
          ? mergeFirstPage(current, page)
          : { search: term, threads: page.threads, nextCursor: page.nextCursor },
      );
    } catch (error) {
      logStoreError("conversations", error);
      setLoaded((current) =>
        current?.search === term
          ? current
          : { search: term, threads: [], nextCursor: null },
      );
    }
  }, []);

  const loadMore = useCallback(async () => {
    const cursor = loaded?.nextCursor;
    if (!cursor || loadingMoreRef.current) return;
    const term = loaded.search;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const page = await conversationService.getConversationPage({
        cursor,
        limit: PAGE_SIZE,
        q: term || undefined,
      });
      if (term !== searchRef.current) return;
      settle(page.threads);
      setLoaded((current) => {
        // A new search or a refresh got there first.
        if (!current || current.nextCursor !== cursor) return current;
        const have = new Set(
          current.threads.map((thread) => thread.conversationSlug),
        );
        return {
          ...current,
          threads: [
            ...current.threads,
            ...page.threads.filter(
              (thread) => !have.has(thread.conversationSlug),
            ),
          ],
          nextCursor: page.nextCursor,
        };
      });
    } catch (error) {
      logStoreError("conversations", error);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [loaded]);

  // queueMicrotask, not a direct call: setting state straight from an
  // effect body cascades renders (the same pattern as the other pages).
  useEffect(() => {
    searchRef.current = search;
    queueMicrotask(refresh);
  }, [refresh, search, syncTick]);

  useEffect(() => {
    const term = query.trim();
    const timer = setTimeout(() => setSearch(term), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  // The end of the list coming into view loads the next page. Observed
  // again after every page, so a page that does not fill the column is
  // followed by the next one straight away.
  useEffect(() => {
    const end = endRef.current;
    if (!end || !loaded?.nextCursor) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMore();
      },
      { root: listRef.current, rootMargin: "0px 0px 150px 0px" },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [loaded?.nextCursor, loadMore]);

  // A new search shows the spinner until its first page is in.
  const threads = loaded && loaded.search === search ? loaded.threads : null;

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

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {threads === null ? (
          <div className="flex justify-center py-10">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        ) : threads.length === 0 ? (
          <p className="flex flex-col items-center gap-2 px-3 py-10 text-center text-sm text-muted-foreground">
            <MessageSquare className="size-5" />
            {t(search === "" ? "chat.inboxEmpty" : "chat.noSearchResults")}
          </p>
        ) : (
          <ul className="space-y-0.5" data-testid="messenger-threads">
            {threads.map((thread) => {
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
            {/* Watched by the observer above: in view, the next page loads. */}
            <li ref={endRef} aria-hidden className="h-px" />
            {loadingMore ? (
              <li className="flex justify-center py-3">
                <Loader2 className="size-4 animate-spin text-primary" />
              </li>
            ) : null}
          </ul>
        )}
      </div>
    </div>
  );
}
