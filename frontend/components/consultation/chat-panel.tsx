"use client";

import { Loader2, Paperclip, SendHorizontal, WifiOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { CallPanel } from "@/components/consultation/call-panel";
import { ChatAttachmentView } from "@/components/consultation/chat-attachment";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage, logStoreError } from "@/lib/api-error";
import { interpolate } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import * as conversationService from "@/services/conversation.service";
import { useRealtimeStore } from "@/store/realtime-store";
import type { ChatMessage, ChatRoom, SendBlockedReason } from "@/types/conversation";

const PAGE_SIZE = 50;
const MAX_LENGTH = 4000;
// Mirrors ConsultationAttachmentService: the backend judges the file by
// its leading bytes, this only keeps the picker tidy and catches an
// oversized file before it is uploaded.
const ACCEPTED_FILE_TYPES = "application/pdf,image/jpeg,image/png,image/webp";
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const BLOCKED_TEXT: Record<SendBlockedReason, "chat.blockedNoConsultation" | "chat.blockedDeleted" | "chat.blockedInactive"> = {
  no_active_consultation: "chat.blockedNoConsultation",
  recipient_deleted: "chat.blockedDeleted",
  recipient_inactive: "chat.blockedInactive",
};

// What to print under a file. The backend falls back to the file name so
// the inbox has something to preview; inside the bubble that name is
// already on the card (or is the picture itself), so only a real caption
// is worth repeating.
function captionOf(message: ChatMessage): string {
  const only = message.attachments?.length === 1 ? message.attachments[0] : null;
  return only && message.content === only.fileName ? "" : message.content;
}

// The chat room of one consultation, used by both the client's and the
// lawyer's consultation page (phase2-data-model.md §3.2).
//
// Messages always come from the backend. Realtime only decides HOW SOON
// this refetches: a verified hint refreshes it at once, and without Agora
// the store's poll timer does the same a few seconds later — so the room
// works either way and never shows anything Agora sent.
export function ChatPanel({
  conversationSlug,
  // Fills whatever box it is put in (the messenger's middle column)
  // instead of being a card of its own with a capped thread.
  fill = false,
}: {
  conversationSlug: string;
  fill?: boolean;
}) {
  const { t } = useTranslation();
  const syncTick = useRealtimeStore((state) => state.syncTick);
  const connected = useRealtimeStore((state) => state.connected);
  const realtimeEnabled = useRealtimeStore(
    (state) => state.session?.realtimeEnabled ?? false,
  );
  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  // The KIND of error, not its text: useTranslation returns a new `t` on
  // every render, so keeping a translated string here would put `t` in
  // load's dependencies and make the effect below refetch on every
  // render.
  const [failure, setFailure] = useState<"load" | "send" | null>(null);
  // A rejected file explains itself (wrong type, too large), so unlike
  // `failure` this keeps the backend's own wording.
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  // Only scroll down for a message that is actually new.
  const newestRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [loadedRoom, page] = await Promise.all([
        conversationService.getChatRoom(conversationSlug),
        conversationService.getMessages(conversationSlug, { limit: PAGE_SIZE }),
      ]);
      setRoom(loadedRoom);
      // The API returns newest first; a thread reads oldest first.
      setMessages([...page.messages].reverse());
      setFailure(null);
    } catch (caught) {
      logStoreError("chat room", caught);
      setFailure("load");
    } finally {
      setLoading(false);
    }
  }, [conversationSlug]);

  // Entering the room marks the other side's messages read and records
  // that we turned up — what the no-show check looks for (§7).
  useEffect(() => {
    void conversationService
      .openChatRoom(conversationSlug)
      .catch((caught) => logStoreError("chat open", caught));
  }, [conversationSlug]);

  // queueMicrotask, not a direct call: setting state straight from an
  // effect body cascades renders (the same pattern as the other pages).
  useEffect(() => {
    queueMicrotask(load);
  }, [load, syncTick]);

  // Scrolls the thread itself, never scrollIntoView: that walks up every
  // scrollable ancestor, so a message arriving while the reader was
  // further down the page yanked the whole page to the top of the room.
  useEffect(() => {
    const newest = messages[messages.length - 1]?.id ?? null;
    if (!newest || newest === newestRef.current) return;
    newestRef.current = newest;
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [messages]);

  const send = async () => {
    const content = draft.trim();
    if (!content || sending) return;
    setSending(true);
    // Generated here, so a retry after a dropped answer cannot store the
    // message twice.
    const clientMessageId = crypto.randomUUID();
    try {
      const sent = await conversationService.sendMessage(
        conversationSlug,
        content,
        clientMessageId,
      );
      setDraft("");
      setMessages((current) =>
        current.some((message) => message.id === sent.id)
          ? current
          : [...current, sent],
      );
      setFailure(null);
    } catch (caught) {
      logStoreError("chat send", caught);
      setFailure("send");
      await load();
    } finally {
      setSending(false);
    }
  };

  // The file goes in one request, with whatever is in the composer as its
  // caption — there is no "attached, not sent yet" state to manage.
  const sendFile = async (file: File) => {
    if (sending) return;
    setFileError(null);
    if (file.size > MAX_FILE_SIZE) {
      setFileError(t("chat.fileTooLarge"));
      return;
    }
    setSending(true);
    const clientMessageId = crypto.randomUUID();
    try {
      const sent = await conversationService.sendFileMessage(
        conversationSlug,
        file,
        draft.trim(),
        clientMessageId,
      );
      setDraft("");
      setMessages((current) =>
        current.some((message) => message.id === sent.id)
          ? current
          : [...current, sent],
      );
      setFailure(null);
    } catch (caught) {
      logStoreError("chat send file", caught);
      setFileError(getApiErrorMessage(caught) ?? t("chat.sendFailed"));
      await load();
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div
        className={cn(
          "flex items-center justify-center",
          fill ? "h-full" : "h-64 rounded-xl border",
        )}
      >
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!room) {
    return (
      <div className="rounded-xl border p-4 text-sm text-muted-foreground">
        {t("chat.loadFailed")}
      </div>
    );
  }

  const partyName = room.otherParty.isDeleted
    ? t("consultation.deletedAccount")
    : (room.otherParty.name ?? "");

  return (
    <section
      data-testid="chat-panel"
      className={cn(
        "flex min-h-0 flex-col",
        fill ? "h-full" : "rounded-xl border",
      )}
    >
      <header className="flex items-center gap-3 border-b px-4 py-3">
        <Avatar className="size-9">
          {room.otherParty.avatarUrl ? (
            <AvatarImage src={room.otherParty.avatarUrl} alt={partyName} />
          ) : null}
          <AvatarFallback>{partyName.charAt(0) || "?"}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{partyName}</p>
          <p className="truncate text-xs text-muted-foreground">
            {room.activeConsultation
              ? room.activeConsultation.hasStarted
                ? room.activeConsultation.serviceName
                : `${room.activeConsultation.serviceName} · ${t("chat.notStartedYet")}`
              : t("chat.noActiveConsultation")}
          </p>
        </div>
        {/* Only shown when Agora is on but not connected: the chat still
            works, it just catches up on the timer. */}
        {realtimeEnabled && !connected ? (
          <span
            title={t("chat.reconnecting")}
            className="flex items-center gap-1 text-xs text-muted-foreground"
          >
            <WifiOff className="size-3.5" />
            {t("chat.reconnecting")}
          </span>
        ) : null}
      </header>

      {/* The call of this consultation (§4, "Gọi điện trong phiên"). It
          reads the room's own state, so a call started by the other side
          shows up with the next refetch — which a hint makes immediate. */}
      <CallPanel
        consultationSlug={room.activeConsultation?.slug ?? null}
        partyName={partyName}
        canCall={room.canCall}
        blockedReason={room.callBlockedReason}
        activeCall={room.activeCall}
        onChanged={() => void load()}
      />

      <div
        ref={threadRef}
        className={cn(
          "flex flex-col overflow-y-auto px-4 py-3",
          fill ? "min-h-0 flex-1" : "max-h-96 min-h-48",
        )}
      >
        {/* A bubble reading the full width of a wide column is hard to
            follow, so the thread keeps a column of its own and centres it. */}
        <div
          className={cn(
            "flex flex-1 flex-col gap-2",
            fill && "mx-auto w-full max-w-2xl",
          )}
        >
        {messages.length === 0 ? (
          <p className="my-auto text-center text-sm text-muted-foreground">
            {t("chat.empty")}
          </p>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap break-words",
                message.mine
                  ? "self-end bg-primary text-primary-foreground"
                  : "self-start bg-muted",
              )}
            >
              {message.attachments?.map((attachment) => (
                <ChatAttachmentView
                  key={attachment.url}
                  attachment={attachment}
                  mine={message.mine}
                />
              ))}
              {captionOf(message) && (
                <p
                  className={
                    message.attachments?.length ? "mt-1.5 text-sm" : undefined
                  }
                >
                  {captionOf(message)}
                </p>
              )}
            </div>
          ))
        )}
        </div>
      </div>

      <footer className="border-t px-4 py-3">
        {room.canSend ? (
          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_FILE_TYPES}
              className="hidden"
              data-testid="chat-file-input"
              onChange={(event) => {
                const file = event.target.files?.[0];
                // Cleared so picking the same file twice still fires.
                event.target.value = "";
                if (file) void sendFile(file);
              }}
            />
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => fileInputRef.current?.click()}
              disabled={sending}
              aria-label={t("chat.attachFile")}
              data-testid="chat-attach"
            >
              <Paperclip className="size-4" />
            </Button>
            <Textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value.slice(0, MAX_LENGTH))}
              onKeyDown={(event) => {
                // Enter sends, Shift+Enter starts a new line.
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send();
                }
              }}
              rows={1}
              placeholder={t("chat.placeholder")}
              className="max-h-32 min-h-10 resize-none"
              data-testid="chat-input"
            />
            <Button
              type="button"
              size="icon"
              onClick={() => void send()}
              disabled={sending || draft.trim().length === 0}
              aria-label={t("chat.send")}
              data-testid="chat-send"
            >
              {sending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <SendHorizontal className="size-4" />
              )}
            </Button>
          </div>
        ) : (
          <p
            data-testid="chat-blocked"
            className="text-sm text-muted-foreground"
          >
            {interpolate(
              t(BLOCKED_TEXT[room.blockedReason ?? "no_active_consultation"]),
              { minutes: room.roomOpensBeforeMinutes },
            )}
          </p>
        )}
        {fileError ? (
          <p data-testid="chat-file-error" className="mt-2 text-sm text-destructive">
            {fileError}
          </p>
        ) : null}
        {failure ? (
          <p className="mt-2 text-sm text-destructive">
            {t(failure === "send" ? "chat.sendFailed" : "chat.loadFailed")}
          </p>
        ) : null}
      </footer>
    </section>
  );
}
