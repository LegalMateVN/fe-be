"use client";

import {
  AudioLines,
  CornerUpLeft,
  FileText,
  Loader2,
  Mic,
  Paperclip,
  Plus,
  SendHorizontal,
  Trash2,
  WifiOff,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import Link from "next/link";

import { CallBar, CallHeaderButtons } from "@/components/consultation/call-panel";
import { ChatCallLine } from "@/components/consultation/chat-call-line";
import {
  ChatMessageRow,
  DateSeparator,
  captionOf,
} from "@/components/consultation/chat-message";
import { EmojiPicker } from "@/components/consultation/emoji-picker";
import { countdownText, useRoomClosing } from "@/components/consultation/use-room-closing";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { VOICE_INPUT_ERROR_KEY, useVoiceInput } from "@/hooks/use-voice-input";
import {
  formatClipDuration,
  useVoiceRecorder,
  type RecorderError,
} from "@/hooks/use-voice-recorder";
import { getApiErrorMessage, logStoreError } from "@/lib/api-error";
import { WaveformBars } from "@/components/consultation/waveform-bars";
import { openCallWindow } from "@/lib/call-window";
import { interpolate } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import * as callService from "@/services/call.service";
import * as conversationService from "@/services/conversation.service";
import { useAuthStore } from "@/store/auth-store";
import { useRealtimeStore } from "@/store/realtime-store";
import type { ChatMessage, ChatRoom, SendBlockedReason } from "@/types/conversation";

const RECORDER_ERROR_KEY: Record<
  RecorderError,
  "chat.voiceUnsupported" | "chat.voiceDenied" | "chat.voiceFailed"
> = {
  unsupported: "chat.voiceUnsupported",
  denied: "chat.voiceDenied",
  failed: "chat.voiceFailed",
};

// Whether what the reader sees of a message changed between two reads.
// Every read mints new signed attachment URLs, so a message that is
// otherwise the same keeps the object already on screen — replacing it
// changed every <img src> on each sync and the pictures flickered. One
// that did change (read, reacted to, unsent) takes the new one, but keeps
// the old attachment links when the files are the same.
function reconcile(previous: ChatMessage | undefined, next: ChatMessage): ChatMessage {
  if (!previous) return next;
  // An older copy never undoes a newer one: a sync that read the thread
  // just before a reaction, an unsend or a read mark can come back after
  // it, and the side that made the change gets no hint to fix it — the
  // reaction vanished until the next sync. Every change bumps changedAt
  // (ConsultationMessagesService).
  if (
    previous.changedAt &&
    next.changedAt &&
    Date.parse(next.changedAt) < Date.parse(previous.changedAt)
  ) {
    return previous;
  }
  const same =
    previous.readAt === next.readAt &&
    (previous.recalled ?? false) === (next.recalled ?? false) &&
    (previous.changedAt ?? "") === (next.changedAt ?? "") &&
    JSON.stringify(previous.reactions ?? []) === JSON.stringify(next.reactions ?? []);
  if (same) return previous;
  const sameFiles =
    (previous.attachments ?? []).map((file) => file.fileName).join("\0") ===
    (next.attachments ?? []).map((file) => file.fileName).join("\0");
  return sameFiles && next.attachments
    ? { ...next, attachments: previous.attachments }
    : next;
}

// The newest changedAt among what the room holds.
function newestChange(messages: ChatMessage[]): string | null {
  let newest: string | null = null;
  for (const message of messages) {
    const stamp = message.changedAt ?? message.createdAt;
    if (!newest || stamp > newest) newest = stamp;
  }
  return newest;
}

const PAGE_SIZE = 50;
const MAX_LENGTH = 4000;
// Mirrors ConsultationAttachmentService: the backend judges the file by
// its leading bytes, this only keeps the picker tidy and catches an
// oversized file before it is uploaded.
const ACCEPTED_FILE_TYPES = "application/pdf,image/jpeg,image/png,image/webp";
const MAX_FILE_SIZE = 10 * 1024 * 1024;
// Mirrors MAX_ATTACHMENTS_PER_MESSAGE on the backend.
const MAX_ATTACHMENTS = 5;

const BLOCKED_TEXT: Record<
  SendBlockedReason,
  | "chat.blockedNoConsultation"
  | "chat.blockedConsultationEnded"
  | "chat.blockedDeleted"
  | "chat.blockedInactive"
> = {
  no_active_consultation: "chat.blockedNoConsultation",
  consultation_ended: "chat.blockedConsultationEnded",
  recipient_deleted: "chat.blockedDeleted",
  recipient_inactive: "chat.blockedInactive",
};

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
  headerAction = null,
}: {
  conversationSlug: string;
  fill?: boolean;
  // Put at the end of the room header, after the call buttons — the
  // messenger uses it for the details column's toggle. The consultation
  // page has no such column and passes nothing.
  headerAction?: ReactNode;
}) {
  const { t, locale } = useTranslation();
  const syncTick = useRealtimeStore((state) => state.syncTick);
  const connected = useRealtimeStore((state) => state.connected);
  const realtimeEnabled = useRealtimeStore(
    (state) => state.session?.realtimeEnabled ?? false,
  );
  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  // What load() reads to ask for changes, without depending on messages.
  const messagesRef = useRef<ChatMessage[]>([]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  // The KIND of error, not its text: useTranslation returns a new `t` on
  // every render, so keeping a translated string here would put `t` in
  // load's dependencies and make the effect below refetch on every
  // render.
  const [failure, setFailure] = useState<"load" | "send" | null>(null);
  // Where the history continues above what is on screen: a cursor from
  // the backend, null once the thread has been read to its start, and
  // undefined until the first fetch answers. A pair keeps one thread
  // across every consultation they ever have together (§3.2) and
  // messages are kept for three years, so "the newest page" is nowhere
  // near all of it.
  const [olderCursor, setOlderCursor] = useState<string | null | undefined>();
  const [loadingOlder, setLoadingOlder] = useState(false);
  // Set once the reader has pulled in a page above the newest one. From
  // then on a sync must not touch the cursor: the newest page's cursor
  // would wind the thread back down to where it started.
  const pagedUpRef = useRef(false);
  // A rejected file explains itself (wrong type, too large), so unlike
  // `failure` this keeps the backend's own wording.
  const [fileError, setFileError] = useState<string | null>(null);
  // Picked but not sent yet. One at a time: a message carries one file
  // (§3.2), and the caption is whatever is in the box when it goes.
  const [attachments, setAttachments] = useState<File[]>([]);
  // One object URL per picked image, revoked when the picks change:
  // created inline they would be new URLs (and a leak) on every render.
  const previews = useMemo(
    () =>
      attachments.map((file) =>
        file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
      ),
    [attachments],
  );
  useEffect(
    () => () => {
      for (const url of previews) if (url) URL.revokeObjectURL(url);
    },
    [previews],
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // The message the next send answers (§3.2), shown above the composer.
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  // Briefly marked after a quote was pressed and the thread scrolled to it.
  const [highlightId, setHighlightId] = useState<string | null>(null);
  // Reacting or unsending failed; cleared by the next one that works.
  const [actionError, setActionError] = useState(false);
  const [recallTarget, setRecallTarget] = useState<ChatMessage | null>(null);
  // Dictation into the box, the same speech recognition the AI chat uses.
  const voiceInput = useVoiceInput({
    locale,
    text: draft,
    onText: (next) => setDraft(next.slice(0, MAX_LENGTH)),
  });
  // A recorded voice message, sent as a clip of its own.
  const recorder = useVoiceRecorder();
  const threadRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  // Whether the reader is parked at the newest message. Scrolling up to
  // read history must not be yanked back by someone else's picture
  // finishing its download.
  const atBottomRef = useRef(true);
  // Only scroll down for a message that is actually new.
  const newestRef = useRef<string | null>(null);

  // Marks the other side's messages read, and records that we turned up —
  // what the no-show check looks for (§7).
  //
  // The dot in the thread list and the badge in the header drop the count
  // straight away rather than waiting for this round trip: the reader is
  // looking at the message, so a dot that outlives their attention by a
  // sync cycle reads as a bug. requestSync then brings everyone the
  // server's own numbers.
  const markRead = useCallback(
    (unread: number) => {
      const store = useRealtimeStore.getState();
      store.markThreadRead(conversationSlug, unread);
      void conversationService
        .openChatRoom(conversationSlug)
        .then(() => store.requestSync())
        .catch((caught) => logStoreError("chat open", caught));
    },
    [conversationSlug],
  );

  const load = useCallback(async () => {
    try {
      const [loadedRoom, page] = await Promise.all([
        conversationService.getChatRoom(conversationSlug),
        conversationService.getMessages(conversationSlug, { limit: PAGE_SIZE }),
      ]);
      setRoom(loadedRoom);
      // The API returns newest first; a thread reads oldest first.
      const fresh = [...page.messages].reverse();
      // A room that has scrolled up holds messages above the newest page;
      // a reaction or an unsend on one of them only arrives by asking what
      // changed since the newest stamp it holds.
      const since = pagedUpRef.current ? newestChange(messagesRef.current) : null;
      const changed = since
        ? await conversationService
            .getMessageChanges(conversationSlug, since)
            .catch(() => [] as ChatMessage[])
        : [];
      const changedById = new Map(changed.map((message) => [message.id, message]));
      setMessages((current) => {
        const seen = new Map(current.map((message) => [message.id, message]));
        const newest = fresh.map((message) => reconcile(seen.get(message.id), message));
        const older = (list: ChatMessage[]) =>
          list.map((message) =>
            changedById.has(message.id)
              ? reconcile(message, changedById.get(message.id)!)
              : message,
          );
        // A sync only ever refetches the newest page, so anything the
        // reader scrolled up for has to be carried over. If the page no
        // longer overlaps what we hold — more than a page arrived while
        // we were away — the older part would leave a hole in the
        // thread, so it goes and the room starts from the newest page
        // again.
        const overlap = current.findIndex(
          (message) => message.id === newest[0]?.id,
        );
        return overlap === -1
          ? newest
          : [...older(current.slice(0, overlap)), ...newest];
      });
      if (!pagedUpRef.current) setOlderCursor(page.nextBefore);
      setFailure(null);
      // Reading the room while sitting in it: a message that arrives now
      // must not stay unread (the badge in the list, and the other side's
      // read mark, both hang off this).
      if (loadedRoom.unreadCount > 0) {
        markRead(loadedRoom.unreadCount);
      }
    } catch (caught) {
      logStoreError("chat room", caught);
      setFailure("load");
    } finally {
      setLoading(false);
    }
  }, [conversationSlug, markRead]);

  // Entering the room: nothing has been fetched yet, so there is no count
  // to hide — the arriving room carries it, and the effects below pick it
  // up from there.
  useEffect(() => {
    markRead(0);
  }, [markRead]);

  // The few minutes after the end before the room closes (§4, "Kết
  // thúc"): counted down above the composer, and the room refetched at
  // the closing time so the composer closes on time.
  const isLawyer = useAuthStore((state) => state.user?.role === "lawyer");
  const closingIn = useRoomClosing(room?.activeConsultation, () => void load());

  // Touching the room is reading it: putting the cursor in the composer,
  // or coming back down to the newest message. Either one marks whatever
  // the last fetch found unread.
  //
  // Remembering how far we have marked keeps a scroll gesture — which
  // fires its handler dozens of times — down to one request, while a
  // message arriving later still gets marked the next time the reader
  // touches the room.
  const markedUpToRef = useRef<string | null>(null);
  const touched = useCallback(() => {
    const unread = room?.unreadCount ?? 0;
    const newest = messages[messages.length - 1]?.id ?? null;
    if (unread <= 0 || !newest || markedUpToRef.current === newest) return;
    markedUpToRef.current = newest;
    markRead(unread);
  }, [markRead, messages, room?.unreadCount]);

  // queueMicrotask, not a direct call: setting state straight from an
  // effect body cascades renders (the same pattern as the other pages).
  useEffect(() => {
    queueMicrotask(load);
  }, [load, syncTick]);

  // Scrolls the thread itself, never scrollIntoView: that walks up every
  // scrollable ancestor, so a message arriving while the reader was
  // further down the page yanked the whole page to the top of the room.
  // Scrolling ourselves fires a scroll event too, and it arrives a frame
  // later — by then a picture may have grown the thread, so the handler
  // below would read "the reader scrolled up" and stop following along.
  // Our own scrolls are therefore stamped and ignored.
  const selfScrollUntilRef = useRef(0);
  const toBottom = useCallback(() => {
    const thread = threadRef.current;
    if (!thread) return;
    thread.scrollTop = thread.scrollHeight;
    atBottomRef.current = true;
    selfScrollUntilRef.current = Date.now() + 200;
  }, []);

  useEffect(() => {
    const newest = messages[messages.length - 1]?.id ?? null;
    if (!newest || newest === newestRef.current) return;
    newestRef.current = newest;
    toBottom();
  }, [messages, toBottom]);

  // Reading back: the page above the one on screen, fetched when the
  // reader reaches the top. Putting older messages in front moves
  // everything down by exactly how much the thread grew, so the line
  // they were reading has to be put back under their eyes — measured
  // before the messages change and restored in a layout effect, before
  // the browser paints.
  const anchorRef = useRef<{ height: number; top: number } | null>(null);
  const loadOlder = useCallback(async () => {
    if (!olderCursor || loadingOlder) return;
    const thread = threadRef.current;
    setLoadingOlder(true);
    pagedUpRef.current = true;
    anchorRef.current = thread
      ? { height: thread.scrollHeight, top: thread.scrollTop }
      : null;
    try {
      const page = await conversationService.getMessages(conversationSlug, {
        limit: PAGE_SIZE,
        before: olderCursor,
      });
      const older = [...page.messages].reverse();
      setOlderCursor(older.length === 0 ? null : page.nextBefore);
      if (older.length > 0) {
        setMessages((current) => {
          // The cursor is exclusive, but a message that somehow came
          // back twice must not be drawn twice.
          const have = new Set(current.map((message) => message.id));
          return [
            ...older.filter((message) => !have.has(message.id)),
            ...current,
          ];
        });
      }
    } catch (caught) {
      logStoreError("chat history", caught);
      anchorRef.current = null;
    } finally {
      setLoadingOlder(false);
    }
  }, [conversationSlug, olderCursor, loadingOlder]);

  useLayoutEffect(() => {
    const thread = threadRef.current;
    const anchor = anchorRef.current;
    if (!thread || !anchor) return;
    anchorRef.current = null;
    thread.scrollTop = thread.scrollHeight - anchor.height + anchor.top;
    // Our own scroll, so the handler below must not read it as the
    // reader moving (see toBottom).
    selfScrollUntilRef.current = Date.now() + 200;
  }, [messages]);

  // Pictures and fonts arrive after the markup does, so the thread grows
  // under the reader: opening a room full of images used to land halfway
  // up. While they are reading the newest message, keep them there.
  //
  // Attached as a callback ref, not in an effect: the first render is the
  // loading spinner, so an effect would look for a thread that is not
  // there yet and never run again.
  const observerRef = useRef<ResizeObserver | null>(null);
  const attachContent = useCallback(
    (element: HTMLDivElement | null) => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      contentRef.current = element;
      if (!element || typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(() => {
        if (atBottomRef.current) toBottom();
      });
      observer.observe(element);
      observerRef.current = observer;
      // The thread has just appeared: start at the newest message.
      toBottom();
    },
    [toBottom],
  );
  useEffect(() => () => observerRef.current?.disconnect(), []);

  // The call of this consultation (§4, "Gọi điện trong phiên") happens in
  // a window of its own, so the room only says one is going on and opens
  // it. Whether there IS one comes from the room's own state, which a
  // hint refetches at once.
  const [callBusy, setCallBusy] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);

  // Straight from the click, with nothing awaited first: a popup opened
  // any later is blocked.
  const openCall = (withVideo: boolean) => {
    setCallError(null);
    // The window is what places the call; it announces itself when it
    // has (lib/call-broadcast.ts) and this room refetches then.
    openCallWindow(conversationSlug, { video: withVideo });
  };

  // Refusing a call, and hanging one up from the room, need no
  // microphone — so they stay here rather than in the window.
  const hangUp = async () => {
    const consultationSlug = room?.activeConsultation?.slug;
    if (!consultationSlug) return;
    setCallBusy(true);
    try {
      await callService.endCall(consultationSlug);
    } catch (caught) {
      logStoreError("call end", caught);
      setCallError(t("call.failed"));
    } finally {
      setCallBusy(false);
      await load();
    }
  };

  const send = async () => {
    const content = draft.trim();
    if (sending) return;
    if (attachments.length > 0) {
      await sendFile(attachments, content);
      return;
    }
    if (!content) return;
    setSending(true);
    // Generated here, so a retry after a dropped answer cannot store the
    // message twice.
    const clientMessageId = crypto.randomUUID();
    try {
      if (voiceInput.listening) voiceInput.stop();
      const sent = await conversationService.sendMessage(
        conversationSlug,
        content,
        clientMessageId,
        replyTo?.id ?? null,
      );
      setDraft("");
      setReplyTo(null);
      setMessages((current) =>
        current.some((message) => message.id === sent.id)
          ? current
          : [...current, sent],
      );
      setFailure(null);
      // Nobody sends us a hint about our own message, so the thread list
      // (and the bell) would sit on the old preview until the next poll.
      useRealtimeStore.getState().requestSync();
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
  // The upload and the message are one request (§3.2), so this runs when
  // the composer is sent, not when the file is picked.
  // Picked from the dialog or pasted from the clipboard — a screenshot
  // arrives as an image/png File with no name, so it gets one.
  const addFiles = (picked: File[]) => {
    if (picked.length === 0) return;
    if (picked.some((file) => file.size > MAX_FILE_SIZE)) {
      setFileError(t("chat.fileTooLarge"));
      return;
    }
    setAttachments((current) => {
      const room = MAX_ATTACHMENTS - current.length;
      if (picked.length > room) {
        setFileError(
          interpolate(t("chat.tooManyFiles"), { max: MAX_ATTACHMENTS }),
        );
      } else {
        setFileError(null);
      }
      return [...current, ...picked.slice(0, Math.max(0, room))];
    });
  };

  const sendFile = async (files: File[], caption: string) => {
    setFileError(null);
    setSending(true);
    const clientMessageId = crypto.randomUUID();
    try {
      const sent = await conversationService.sendFileMessage(
        conversationSlug,
        files,
        caption,
        clientMessageId,
        replyTo?.id ?? null,
      );
      setDraft("");
      setAttachments([]);
      setReplyTo(null);
      setMessages((current) =>
        current.some((message) => message.id === sent.id)
          ? current
          : [...current, sent],
      );
      setFailure(null);
      useRealtimeStore.getState().requestSync();
    } catch (caught) {
      logStoreError("chat send file", caught);
      setFileError(getApiErrorMessage(caught) ?? t("chat.sendFailed"));
      await load();
    } finally {
      setSending(false);
    }
  };

  // Stops the recorder and sends what it caught as a voice message.
  const sendVoice = async () => {
    const clip = await recorder.stop();
    if (!clip) return;
    setSending(true);
    setFileError(null);
    try {
      const sent = await conversationService.sendVoiceMessage(
        conversationSlug,
        clip.blob,
        clip.durationMs,
        crypto.randomUUID(),
        replyTo?.id ?? null,
        clip.waveform,
      );
      setReplyTo(null);
      setMessages((current) =>
        current.some((message) => message.id === sent.id)
          ? current
          : [...current, sent],
      );
      useRealtimeStore.getState().requestSync();
    } catch (caught) {
      logStoreError("chat send voice", caught);
      setFileError(getApiErrorMessage(caught) ?? t("chat.sendFailed"));
    } finally {
      setSending(false);
    }
  };

  // Puts a message the backend handed back in place of the one shown.
  const replace = (updated: ChatMessage) =>
    setMessages((current) =>
      current.map((message) =>
        message.id === updated.id ? reconcile(message, updated) : message,
      ),
    );

  const react = async (message: ChatMessage, emoji: string | null) => {
    try {
      replace(await conversationService.setReaction(conversationSlug, message.id, emoji));
      setActionError(false);
    } catch (caught) {
      logStoreError("chat react", caught);
      setActionError(true);
    }
  };

  const recall = async (message: ChatMessage) => {
    try {
      replace(await conversationService.recallMessage(conversationSlug, message.id));
      setActionError(false);
      if (replyTo?.id === message.id) setReplyTo(null);
      // The inbox preview of this thread changes too.
      useRealtimeStore.getState().requestSync();
    } catch (caught) {
      logStoreError("chat recall", caught);
      setActionError(true);
    }
  };

  const startReply = (message: ChatMessage) => {
    setReplyTo(message);
    inputRef.current?.focus();
  };

  // Pressing a quote scrolls to the original, pulling in older pages when
  // it is above what is loaded (a few at most: a quote of something years
  // back is not worth reading the whole thread for).
  const jumpTo = async (messageId: string) => {
    const find = () =>
      threadRef.current?.querySelector<HTMLElement>(
        `[data-message-id="${CSS.escape(messageId)}"]`,
      );
    let target = find();
    for (let tries = 0; !target && tries < 5 && olderCursor; tries += 1) {
      await loadOlder();
      await new Promise((resolve) => requestAnimationFrame(resolve));
      target = find();
    }
    const thread = threadRef.current;
    if (!target || !thread) return;
    thread.scrollTop =
      target.offsetTop - thread.offsetTop - thread.clientHeight / 2 + target.clientHeight / 2;
    atBottomRef.current = false;
    selfScrollUntilRef.current = Date.now() + 200;
    setHighlightId(messageId);
    setTimeout(() => setHighlightId((current) => (current === messageId ? null : current)), 1600);
  };

  // An emoji goes in where the caret is, not always at the end.
  const insertEmoji = (emoji: string) => {
    const box = inputRef.current;
    const start = box?.selectionStart ?? draft.length;
    const end = box?.selectionEnd ?? draft.length;
    const next = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`.slice(0, MAX_LENGTH);
    setDraft(next);
    requestAnimationFrame(() => {
      box?.focus();
      const caret = start + emoji.length;
      box?.setSelectionRange(caret, caret);
    });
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
  // "Đã xem" sits under my newest message only, the way a chat app does.
  const lastMineId =
    [...messages]
      .reverse()
      // A call is a record, not something said: "seen" goes on the last
      // message we wrote.
      .find((message) => message.mine && !message.recalled && message.type !== "call")
      ?.id ?? null;
  const replyName = replyTo ? (replyTo.mine ? null : partyName) : null;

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
        <CallHeaderButtons
          canCall={room.canCall}
          blockedReason={room.callBlockedReason}
          activeCall={room.activeCall}
          busy={callBusy}
          onCall={openCall}
        />
        {headerAction}
      </header>

      <CallBar
        activeCall={room.activeCall}
        partyName={partyName}
        busy={callBusy}
        error={callError}
        onOpen={() => openCall(false)}
        onHangUp={() => void hangUp()}
      />

      <div
        ref={threadRef}
        data-testid="chat-thread"
        onScroll={(event) => {
          const box = event.currentTarget;
          // Reaching the top asks for the page above, even on a scroll
          // we caused ourselves: putting older messages in leaves the
          // reader at the top again when the page was short.
          if (box.scrollTop < 120) void loadOlder();
          if (Date.now() < selfScrollUntilRef.current) return;
          atBottomRef.current =
            box.scrollHeight - box.scrollTop - box.clientHeight < 80;
          // Reading down to the newest message is reading it.
          if (atBottomRef.current) touched();
        }}
        className={cn(
          // Chrome's scroll anchoring fights the stick-to-bottom above when
          // a picture above the fold changes height.
          "flex flex-col overflow-y-auto px-4 py-3 [overflow-anchor:none]",
          fill ? "min-h-0 flex-1" : "max-h-96 min-h-48",
        )}
      >
        <div ref={attachContent} className="flex flex-1 flex-col gap-2">
        {loadingOlder ? (
          <Loader2
            data-testid="chat-loading-older"
            className="mx-auto size-4 shrink-0 animate-spin text-muted-foreground"
          />
        ) : null}
        {messages.length === 0 ? (
          <p className="my-auto text-center text-sm text-muted-foreground">
            {t("chat.empty")}
          </p>
        ) : (
          messages.map((message, index) => {
            const previous = messages[index - 1];
            const day = new Date(message.createdAt);
            const newDay =
              !previous ||
              new Date(previous.createdAt).toDateString() !== day.toDateString();
            return (
              <Fragment key={message.id}>
                {newDay ? <DateSeparator date={day} locale={locale} /> : null}
                {message.type === "call" ? (
                  <ChatCallLine message={message} />
                ) : (
                  <ChatMessageRow
                    message={message}
                    partyName={partyName}
                    canReply={room.canSend && !message.recalled}
                    canAct={room.canSend}
                    highlighted={highlightId === message.id}
                    status={
                      message.id === lastMineId
                        ? message.readAt
                          ? "seen"
                          : "sent"
                        : null
                    }
                    onReply={() => startReply(message)}
                    onReact={(emoji) => void react(message, emoji)}
                    onRecall={() => setRecallTarget(message)}
                    onJump={(id) => void jumpTo(id)}
                  />
                )}
              </Fragment>
            );
          })
        )}
        </div>
      </div>

      <footer className="border-t px-4 py-3">
        {closingIn !== null ? (
          <p
            role="status"
            data-testid="chat-room-closing"
            className="mb-2 rounded-md bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400"
          >
            {interpolate(t("chat.roomClosingIn"), { time: countdownText(closingIn) })}
          </p>
        ) : null}
        {room.canSend ? (
          <div className="space-y-2">
            {replyTo ? (
              <div
                data-testid="chat-reply-bar"
                className="flex items-start gap-2 rounded-lg border-l-4 border-primary/60 bg-muted/60 px-3 py-1.5 text-xs"
              >
                <CornerUpLeft className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">
                    {replyName === null
                      ? t("chat.replyingToSelf")
                      : interpolate(t("chat.replyingTo"), { name: replyName })}
                  </span>
                  <span className="line-clamp-1 text-muted-foreground">
                    {captionOf(replyTo) ||
                      (replyTo.type === "voice"
                        ? t("chat.quoteVoice")
                        : t("chat.quoteAttachment"))}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setReplyTo(null)}
                  aria-label={t("chat.cancelReply")}
                  data-testid="chat-reply-cancel"
                  className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ) : null}
            {/* Picked, not sent: a row of cards like the AI composer's —
                an image shows itself, anything else shows what it is, and
                each can be taken back off. */}
            {attachments.length > 0 ? (
              <div
                data-testid="chat-attachment-draft"
                className="flex flex-wrap gap-2"
              >
                {attachments.map((file, index) => (
                  <span
                    key={`${file.name}-${index}`}
                    className="group relative flex items-center gap-2 rounded-xl border bg-muted/50 p-2 pr-7"
                  >
                    {previews[index] ? (
                      // A local blob: URL, nothing for next/image to optimise.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={previews[index]}
                        alt=""
                        className="size-12 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-background">
                        <FileText className="size-5 text-muted-foreground" />
                      </span>
                    )}
                    <span className="min-w-0 max-w-40">
                      <span className="block truncate text-sm font-medium">
                        {file.name}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {Math.max(1, Math.round(file.size / 1024))} KB
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((current) =>
                          current.filter((_, at) => at !== index),
                        )
                      }
                      disabled={sending}
                      aria-label={t("chat.removeAttachment")}
                      data-testid="chat-attachment-remove"
                      className="absolute top-1 right-1 rounded-full bg-background/90 p-0.5 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  </span>
                ))}
                {attachments.length < MAX_ATTACHMENTS ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={sending}
                    aria-label={t("chat.attachFile")}
                    data-testid="chat-attachment-add"
                    className="flex size-[68px] items-center justify-center rounded-xl border border-dashed text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    <Plus className="size-5" />
                  </button>
                ) : null}
              </div>
            ) : null}
          {recorder.recording ? (
            <div
              data-testid="chat-recording"
              className="flex items-center gap-2 rounded-xl border bg-muted/40 px-2 py-1"
            >
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={recorder.cancel}
                aria-label={t("chat.voiceCancel")}
                title={t("chat.voiceCancel")}
                data-testid="chat-recording-cancel"
              >
                <Trash2 className="size-4" />
              </Button>
              <span className="size-2.5 animate-pulse rounded-full bg-destructive" />
              <span className="text-sm tabular-nums" data-testid="chat-recording-time">
                {formatClipDuration(recorder.elapsedMs)}
              </span>
              {/* What the microphone hears, newest on the right. */}
              <span className="sr-only">{t("chat.voiceRecording")}</span>
              <WaveformBars
                levels={recorder.levels}
                bars={40}
                live
                className="min-w-0 flex-1 overflow-hidden text-destructive"
                testId="chat-recording-levels"
              />
              <Button
                type="button"
                size="icon"
                onClick={() => void sendVoice()}
                aria-label={t("chat.voiceSend")}
                title={t("chat.voiceSend")}
                data-testid="chat-recording-send"
              >
                <SendHorizontal className="size-4" />
              </Button>
            </div>
          ) : (
          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_FILE_TYPES}
              className="hidden"
              data-testid="chat-file-input"
              multiple
              onChange={(event) => {
                const picked = [...(event.target.files ?? [])];
                // Cleared so picking the same file twice still fires.
                event.target.value = "";
                addFiles(picked);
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
            <EmojiPicker onPick={insertEmoji} disabled={sending} />
            <Textarea
              ref={inputRef}
              value={draft}
              onFocus={touched}
              onChange={(event) => setDraft(event.target.value.slice(0, MAX_LENGTH))}
              onPaste={(event) => {
                const pasted = [...event.clipboardData.files];
                if (pasted.length === 0) return;
                // A pasted screenshot would otherwise do nothing at all.
                event.preventDefault();
                addFiles(
                  pasted.map((file) =>
                    file.name
                      ? file
                      : new File([file], `${t("chat.pastedImageName")}.png`, {
                          type: file.type || "image/png",
                        }),
                  ),
                );
              }}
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
              variant="ghost"
              onClick={voiceInput.toggle}
              disabled={sending}
              aria-label={
                voiceInput.listening ? t("chat.voiceInputStop") : t("chat.voiceInputStart")
              }
              title={voiceInput.listening ? t("chat.voiceInputStop") : t("chat.voiceInputStart")}
              aria-pressed={voiceInput.listening}
              data-testid="chat-dictate"
              className={cn(
                voiceInput.listening &&
                  "animate-pulse bg-destructive/10 text-destructive hover:bg-destructive/20",
              )}
            >
              <AudioLines className="size-4" />
            </Button>
            {draft.trim().length === 0 && attachments.length === 0 ? (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => {
                  if (voiceInput.listening) voiceInput.stop();
                  void recorder.start();
                }}
                disabled={sending}
                aria-label={t("chat.recordVoice")}
                title={t("chat.recordVoice")}
                data-testid="chat-record"
              >
                {sending ? <Loader2 className="size-4 animate-spin" /> : <Mic className="size-4" />}
              </Button>
            ) : (
            <Button
              type="button"
              size="icon"
              onClick={() => void send()}
              disabled={
                sending || (draft.trim().length === 0 && attachments.length === 0)
              }
              aria-label={t("chat.send")}
              data-testid="chat-send"
            >
              {sending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <SendHorizontal className="size-4" />
              )}
            </Button>
            )}
          </div>
          )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <p
              data-testid="chat-blocked"
              className="flex-1 text-sm text-muted-foreground"
            >
              {room.blockedReason === "consultation_ended" && isLawyer
                ? t("chat.blockedConsultationEndedLawyer")
                : interpolate(
                    t(BLOCKED_TEXT[room.blockedReason ?? "no_active_consultation"]),
                    { minutes: room.roomOpensBeforeMinutes },
                  )}
            </p>
            {/* The room closed with the outcome still missing: the lawyer's
                way to the form that completes the consultation. */}
            {room.blockedReason === "consultation_ended" &&
            isLawyer &&
            room.endedConsultation ? (
              <Link
                href={`/lawyer/consultations/${room.endedConsultation.slug}`}
                data-testid="chat-send-outcome"
                className={buttonVariants({ size: "sm" })}
              >
                {t("chat.sendOutcome")}
              </Link>
            ) : null}
          </div>
        )}
        {voiceInput.error ? (
          <p data-testid="chat-voice-error" className="mt-2 text-sm text-destructive">
            {t(VOICE_INPUT_ERROR_KEY[voiceInput.error])}
          </p>
        ) : null}
        {recorder.error ? (
          <p data-testid="chat-record-error" className="mt-2 text-sm text-destructive">
            {t(RECORDER_ERROR_KEY[recorder.error])}
          </p>
        ) : null}
        {actionError ? (
          <p className="mt-2 text-sm text-destructive">{t("chat.actionFailed")}</p>
        ) : null}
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

      <AlertDialog
        open={recallTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRecallTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("chat.recallConfirm")}</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              data-testid="chat-recall-confirm"
              onClick={() => {
                const target = recallTarget;
                setRecallTarget(null);
                if (target) void recall(target);
              }}
            >
              {t("chat.recall")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
