import { create } from "zustand";
import * as chatService from "@/services/chat.service";
import { getApiErrorMessage, logStoreError } from "@/lib/api-error";
import type {
  AttachmentPayload,
  ChatHistoryItem,
  ChatMessageDto,
  Citation,
  ComposerAttachment,
  Message,
  MessageFeedback,
} from "@/types/chat";
import { translate } from "@/lib/i18n/translations";
import { useLocaleStore } from "@/store/locale-store";
import { useThinkingLevelStore } from "@/store/thinking-level-store";

function t(key: Parameters<typeof translate>[1]) {
  return translate(useLocaleStore.getState().locale, key);
}

// A temporary key for messagesBySession/generatingSessionIds/
// abortControllersBySession when NO session is selected yet
// (activeSessionId === null, the "new conversation" screen before the
// first message is typed). 0 collides with neither a real id (the BE
// auto-increments from 1) nor a draft id (always negative, see
// createNewSession). Exported so chat-interface.tsx uses the same key
// when activeSessionId is null.
export const NEW_SESSION_KEY = 0;

interface ChatState {
  // Keyed by session id (a real positive id, a negative draft id, or
  // NEW_SESSION_KEY) — NO LONGER one shared flat array. Same reason as
  // `drafts` below: ChatInterface unmounts/remounts on every route
  // change, and beyond that, selectSession() can also overwrite the state
  // of a session OTHER THAN the one currently streaming (see sendMessage)
  // — splitting by key keeps each session's own content/streaming state
  // correct, independent of whichever session is currently displayed.
  messagesBySession: Record<number, Message[]>;
  chatHistory: ChatHistoryItem[];
  activeSessionId: number | null;
  // Now only means "fetching message history" (inside selectSession) —
  // NO LONGER used for "generating an answer" (see generatingSessionIds),
  // since sharing one flag before meant switching sessions while the AI
  // was answering lost the "thinking" indicator for the old session.
  isLoading: boolean;
  // Which sessions currently have an in-flight sendMessage stream (keyed
  // by id, not by the currently displayed session) — used to: (1)
  // re-show the correct "thinking" indicator/Stop button when returning
  // to that session, (2) show a blinking dot in the sidebar for sessions
  // running in the background.
  generatingSessionIds: Record<number, true>;
  error: string | null;
  // Lazy loading chat history: a cursor to fetch the next older page
  // (null = reached the session's very first message, nothing more to
  // load).
  messagesCursor: string | null;
  isLoadingMoreMessages: boolean;
  // Lazy loading the UNPINNED session list in the sidebar — pinned
  // sessions are always loaded in full (see fetchSessions). null =
  // reached the oldest unpinned session, nothing more to load.
  sessionsCursor: string | null;
  isLoadingMoreSessions: boolean;
  // The controller for each in-flight send, keyed by session id — allows
  // multiple sessions to stream in parallel (send in A, then switch to B
  // and send there too), and the Stop button only cancels the session
  // currently being viewed.
  abortControllersBySession: Record<number, AbortController>;
  // The UNSENT input box content, keyed by session id (a negative id =
  // a draft session not yet saved on the BE, "new" = no session selected
  // yet). Lives in the store (not useState in ChatInterface) because
  // every route change "/" <-> "/sessions/[id]" is a DIFFERENT page.tsx
  // -> Next.js fully unmounts ChatInterface, losing all local state —
  // switching to another session and back used to wipe out whatever was
  // half-typed. The store is module-level, surviving those mount/unmount
  // cycles.
  drafts: Record<string, string>;
  // Attachments CURRENTLY BEING COMPOSED (not yet sent), keyed the same
  // as `drafts` — kept as a separate map instead of merging into one
  // object with the text, so the existing setDraft(key, text) API doesn't
  // need changing (it only touches text). See ComposerAttachment.
  draftAttachments: Record<string, ComposerAttachment[]>;

  fetchSessions: () => Promise<void>;
  loadOlderSessions: () => Promise<void>;
  selectSession: (
    id: number | null,
    opts?: { skipFetch?: boolean },
  ) => Promise<void>;
  loadOlderMessages: () => Promise<void>;
  createNewSession: () => void;
  setDraft: (key: string, text: string) => void;
  setDraftAttachments: (key: string, attachments: ComposerAttachment[]) => void;
  togglePin: (id: number) => Promise<void>;
  renameSession: (id: number, title: string) => Promise<void>;
  deleteSession: (id: number) => Promise<void>;
  reorderSession: (
    id: number,
    prevId: number | null,
    nextId: number | null,
  ) => Promise<void>;
  sendMessage: (
    text: string,
    attachments?: AttachmentPayload[],
  ) => Promise<void>;
  stopGenerating: (sessionId: number) => void;
  // Patches the user's 👍/👎 on one answer in local state (the caller
  // has already sent it, or is about to — see AnswerFeedback).
  setMessageFeedback: (
    sessionId: number,
    messageId: string | number,
    feedback: MessageFeedback | null,
  ) => void;
}

// "11:40": hours and minutes, like every other time in the app (the
// browser's default toLocaleTimeString() gave "11:40:12 AM").
const formatTime = (date: Date) =>
  date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
const now = () => formatTime(new Date());

const toMessage = (dto: ChatMessageDto, index: number): Message => ({
  id: dto.id ?? dto._id ?? `msg-${index}-${Date.now()}`,
  role: dto.role,
  content: dto.content,
  timestamp: dto.createdAt ? formatTime(new Date(dto.createdAt)) : now(),
  citations: dto.citations ?? undefined,
  language: dto.language ?? undefined,
  attachments: dto.attachments ?? undefined,
  status: dto.status ?? undefined,
  practiceArea: dto.practiceArea ?? undefined,
  lawyers: dto.lawyers ?? undefined,
  bookingDraft: dto.bookingDraft ?? undefined,
  links: dto.links ?? undefined,
  feedback: dto.feedback ?? null,
});

export const useChatStore = create<ChatState>((set, get) => ({
  // The "new conversation" screen (no messages yet) shows its own
  // greeting in page.tsx when messages is empty — no need to fake a
  // message to do that.
  messagesBySession: {},
  chatHistory: [],
  activeSessionId: null,
  isLoading: false,
  generatingSessionIds: {},
  error: null,
  messagesCursor: null,
  isLoadingMoreMessages: false,
  sessionsCursor: null,
  isLoadingMoreSessions: false,
  abortControllersBySession: {},
  drafts: {},
  draftAttachments: {},

  setDraft: (key, text) => {
    set((state) => {
      // Empty deletes the key entirely instead of storing an empty
      // string — avoids the `drafts` object growing unbounded across
      // many sent/deleted sessions.
      if (!text) {
        if (!(key in state.drafts)) return state;
        const { [key]: _omit, ...rest } = state.drafts;
        return { drafts: rest };
      }
      return { drafts: { ...state.drafts, [key]: text } };
    });
  },

  setDraftAttachments: (key, attachments) => {
    set((state) => {
      if (attachments.length === 0) {
        if (!(key in state.draftAttachments)) return state;
        const { [key]: _omit, ...rest } = state.draftAttachments;
        return { draftAttachments: rest };
      }
      return {
        draftAttachments: { ...state.draftAttachments, [key]: attachments },
      };
    });
  },

  fetchSessions: async () => {
    try {
      // No cursor -> pinned sessions (all of them) + the first page of
      // unpinned sessions (lazy-loaded, see loadOlderSessions). Called
      // again on every mount/remount (not just the first time), so it
      // ALWAYS replaces the "already loaded" part with the freshest first
      // page — if the user had scrolled through several pages, resetting
      // back to the start is acceptable behavior (same as
      // loadOlderMessages resetting every time another session is
      // opened).
      const page = await chatService.getSessions();
      const history: ChatHistoryItem[] = [...page.pinned, ...page.recent].map(
        (s) => ({
          id: s.id,
          slug: s.slug,
          title: s.title,
          isPinned: s.isPinned,
        }),
      );

      set((state) => {
        const drafts = state.chatHistory.filter((chat) => chat.id < 0);
        // fetchSessions() re-runs EVERY TIME a session is switched
        // (ChatInterface remounts per the /sessions/[id] route), not just
        // on the initial mount — if the `history` order from the BE were
        // used as-is, the "move to the top of the list" position that
        // sendMessage() applies at send time (see the reorder block in
        // sendMessage) would get overwritten right on the next fetch,
        // even while that session is still streaming — looking like it's
        // running yet sliding back down on its own. This re-pins it RIGHT
        // HERE, on every fetch, to self-"heal" no matter how many times
        // it remounts while still generating.
        const generating = history.filter(
          (chat) => state.generatingSessionIds[chat.id],
        );
        const rest = history.filter(
          (chat) => !state.generatingSessionIds[chat.id],
        );
        return { chatHistory: [...drafts, ...generating, ...rest] };
      });
      set({ sessionsCursor: page.nextCursor });
      // Only loads the list for the sidebar — no longer selects any
      // session here on its own. Which session is active is now decided
      // by the URL (see the URL <-> store sync effect in ChatInterface),
      // avoiding a reload always jumping to the first session in the
      // list regardless of which one was being viewed.
    } catch (err) {
      logStoreError("Lỗi lấy danh sách chat", err);
    }
  },

  // Scrolling to the BOTTOM of the sidebar calls this to fetch the next,
  // older page of UNPINNED sessions — appended to the END of chatHistory
  // (keeping the pinned part + what's already loaded), mirroring
  // loadOlderMessages in the message pane.
  loadOlderSessions: async () => {
    const { sessionsCursor, isLoadingMoreSessions } = get();
    if (!sessionsCursor || isLoadingMoreSessions) return;

    set({ isLoadingMoreSessions: true });
    try {
      const page = await chatService.getSessions(sessionsCursor);
      const more: ChatHistoryItem[] = page.recent.map((s) => ({
        id: s.id,
        slug: s.slug,
        title: s.title,
        isPinned: s.isPinned,
      }));
      set((state) => ({
        chatHistory: [...state.chatHistory, ...more],
        sessionsCursor: page.nextCursor,
      }));
    } catch (err) {
      logStoreError("Lỗi lấy thêm danh sách chat", err);
    } finally {
      set({ isLoadingMoreSessions: false });
    }
  },

  selectSession: async (id, opts = {}) => {
    set({ activeSessionId: id });

    if (opts.skipFetch) return;

    if (!id || id < 0) {
      set({ messagesCursor: null });
      return;
    }

    // This session has an in-flight answer running in the background
    // (the user left and came back) — messagesBySession[id] is being
    // live-updated by sendMessage's SSE handler, refetching history now
    // could return incomplete/stale data (the BE hasn't finished saving
    // yet), and overwriting it would lose the in-progress stream.
    if (get().generatingSessionIds[id]) return;

    set({ isLoading: true, messagesCursor: null });
    try {
      const page = await chatService.getMessages(id);
      set((state) => ({
        messagesBySession: {
          ...state.messagesBySession,
          [id]: page.messages.map(toMessage),
        },
        messagesCursor: page.nextCursor,
      }));
    } catch (err) {
      logStoreError("Lỗi lấy lịch sử tin nhắn", err);
      set((state) => ({
        messagesBySession: { ...state.messagesBySession, [id]: [] },
        messagesCursor: null,
      }));
    } finally {
      set({ isLoading: false });
    }
  },

  // Scrolling to the top of the chat pane calls this to fetch the next
  // older page — prepended to the START of the messages array (keeping
  // old->new order), page.tsx compensates the scroll offset itself after
  // the DOM updates so the screen doesn't jump.
  loadOlderMessages: async () => {
    const { activeSessionId, messagesCursor, isLoadingMoreMessages } = get();
    if (!activeSessionId || activeSessionId < 0) return;
    if (!messagesCursor || isLoadingMoreMessages) return;

    set({ isLoadingMoreMessages: true });
    try {
      const page = await chatService.getMessages(
        activeSessionId,
        messagesCursor,
      );
      set((state) => ({
        messagesBySession: {
          ...state.messagesBySession,
          [activeSessionId]: [
            ...page.messages.map(toMessage),
            ...(state.messagesBySession[activeSessionId] ?? []),
          ],
        },
        messagesCursor: page.nextCursor,
      }));
    } catch (err) {
      logStoreError("Lỗi lấy thêm lịch sử tin nhắn", err);
    } finally {
      set({ isLoadingMoreMessages: false });
    }
  },

  createNewSession: () => {
    const draftId = -Date.now();
    set((state) => ({
      chatHistory: [
        { id: draftId, title: t("chat.draftSessionTitle") },
        ...state.chatHistory.filter((chat) => chat.id > 0),
      ],
    }));
    get().selectSession(draftId);
  },

  togglePin: async (id) => {
    if (id < 0) return; // phiên nháp chưa lưu ở BE, chưa thể ghim

    const target = get().chatHistory.find((chat) => chat.id === id);
    if (!target) return;
    const nextPinned = !target.isPinned;

    set((state) => ({
      chatHistory: state.chatHistory.map((chat) =>
        chat.id === id ? { ...chat, isPinned: nextPinned } : chat,
      ),
    }));

    try {
      await chatService.updateSessionPin(id, nextPinned);
    } catch (err) {
      logStoreError("Lỗi khi ghim phiên chat", err);
      // Rolls back if the BE rejects it/there's a network error.
      set((state) => ({
        chatHistory: state.chatHistory.map((chat) =>
          chat.id === id ? { ...chat, isPinned: !nextPinned } : chat,
        ),
      }));
    }
  },

  renameSession: async (id, title) => {
    const trimmed = title.trim();
    if (!trimmed) return;

    const previous = get().chatHistory.find((chat) => chat.id === id);
    if (!previous || previous.title === trimmed) return;

    set((state) => ({
      chatHistory: state.chatHistory.map((chat) =>
        chat.id === id ? { ...chat, title: trimmed } : chat,
      ),
    }));

    if (id < 0) return; // phiên nháp — chưa có gì trên BE để đổi tên

    try {
      await chatService.updateSessionTitle(id, trimmed);
    } catch (err) {
      logStoreError("Lỗi khi đổi tên phiên chat", err);
      set((state) => ({
        chatHistory: state.chatHistory.map((chat) =>
          chat.id === id ? { ...chat, title: previous.title } : chat,
        ),
      }));
    }
  },

  deleteSession: async (id) => {
    const chatHistory = get().chatHistory;
    const index = chatHistory.findIndex((chat) => chat.id === id);
    if (index === -1) return;

    const removed = chatHistory[index];
    const wasActive = get().activeSessionId === id;
    const nextHistory = chatHistory.filter((chat) => chat.id !== id);

    // Deleting a session while it's still streaming — cancels the
    // in-flight request too, so it doesn't keep writing to
    // messagesBySession[id] after it's been deleted.
    get().abortControllersBySession[id]?.abort();

    set((state) => {
      const { [String(id)]: _omit, ...restDrafts } = state.drafts;
      const { [String(id)]: _omitAtt, ...restDraftAttachments } =
        state.draftAttachments;
      const { [id]: _omitMsgs, ...restMessagesBySession } =
        state.messagesBySession;
      const { [id]: _omitGenerating, ...restGenerating } =
        state.generatingSessionIds;
      const { [id]: _omitController, ...restControllers } =
        state.abortControllersBySession;
      return {
        chatHistory: nextHistory,
        drafts: restDrafts,
        draftAttachments: restDraftAttachments,
        messagesBySession: restMessagesBySession,
        generatingSessionIds: restGenerating,
        abortControllersBySession: restControllers,
      };
    });

    // Deleting exactly the currently open session -> opens a NEW
    // conversation (consistent with the "New conversation" button, see
    // handleNewConversation in chat-interface.tsx), does NOT jump to the
    // first remaining session in the list — that used to surprise users
    // with the content of a different, old conversation right after
    // clicking delete.
    if (wasActive) {
      get().createNewSession();
    }

    if (id < 0) return; // phiên nháp — chưa có gì trên BE để xoá

    try {
      await chatService.deleteSession(id);
    } catch (err) {
      logStoreError("Lỗi khi xoá phiên chat", err);
      set((state) => {
        const restored = [...state.chatHistory];
        restored.splice(index, 0, removed);
        return { chatHistory: restored };
      });
    }
  },

  reorderSession: async (id, prevId, nextId) => {
    if (id < 0) return; // phiên nháp — chưa có gì trên BE để sắp xếp

    const previousOrder = get().chatHistory;
    const dragged = previousOrder.find((chat) => chat.id === id);
    if (!dragged) return;

    // Optimistic: immediately inserts the dragged item at its new
    // position in the current list (between prevId and nextId), the UI
    // responds right away without waiting for the BE.
    const withoutDragged = previousOrder.filter((chat) => chat.id !== id);
    const insertAt =
      nextId !== null
        ? withoutDragged.findIndex((chat) => chat.id === nextId)
        : withoutDragged.length;
    const reordered = [...withoutDragged];
    reordered.splice(
      insertAt === -1 ? reordered.length : insertAt,
      0,
      dragged,
    );

    set({ chatHistory: reordered });

    try {
      await chatService.reorderSession(id, prevId, nextId);
    } catch (err) {
      logStoreError("Lỗi khi sắp xếp lại phiên chat", err);
      set({ chatHistory: previousOrder });
    }
  },

  sendMessage: async (text, attachments = []) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: now(),
    };
    // An empty answer bubble, filled in gradually as each SSE chunk
    // arrives.
    const botMessageId = `bot-${Date.now()}`;
    const botMessage: Message = {
      id: botMessageId,
      role: "assistant",
      content: "",
      timestamp: now(),
    };

    const controller = new AbortController();
    // A temporary key for per-session state before the real id is known
    // (a new session or a draft session) — migrated to the real id as
    // soon as createSession finishes, see the `isNewSession` block below.
    const draftKey = get().activeSessionId ?? NEW_SESSION_KEY;

    set((state) => ({
      messagesBySession: {
        ...state.messagesBySession,
        [draftKey]: [
          ...(state.messagesBySession[draftKey] ?? []),
          userMessage,
          botMessage,
        ],
      },
      generatingSessionIds: { ...state.generatingSessionIds, [draftKey]: true },
      abortControllersBySession: {
        ...state.abortControllersBySession,
        [draftKey]: controller,
      },
      error: null,
    }));

    let sessionId = draftKey;
    // The AI bubble is showing temporary status text (e.g. "Đang đọc tệp
    // đính kèm...") instead of real answer content — the FIRST content
    // chunk received must REPLACE (not append to) this temporary text.
    // Declared OUTSIDE the try so catch (handling an AbortError from
    // clicking Stop) can read it too.
    let showingStatusPlaceholder = false;

    try {
      let isNewSession = false;

      // No real session yet (the first chat, or currently on a draft
      // session) — creates the session on the BE before saving the
      // message.
      if (!sessionId || sessionId < 0) {
        isNewSession = true;

        const words = trimmed.split(" ");
        let title = words.slice(0, 6).join(" ");
        if (words.length > 6) title += "...";

        const newSession = await chatService.createSession(title);
        sessionId = newSession.id;

        set((state) => {
          const { [draftKey]: draftMessages, ...restMessages } =
            state.messagesBySession;
          const { [draftKey]: _dropGenerating, ...restGenerating } =
            state.generatingSessionIds;
          const { [draftKey]: _dropController, ...restControllers } =
            state.abortControllersBySession;
          return {
            chatHistory:
              draftKey && draftKey < 0
                ? state.chatHistory.map((chat) =>
                    chat.id === draftKey
                      ? {
                          id: newSession.id,
                          slug: newSession.slug,
                          title: newSession.title,
                        }
                      : chat,
                  )
                : [
                    {
                      id: newSession.id,
                      slug: newSession.slug,
                      title: newSession.title,
                    },
                    ...state.chatHistory,
                  ],
            messagesBySession: { ...restMessages, [sessionId]: draftMessages ?? [] },
            generatingSessionIds: { ...restGenerating, [sessionId]: true },
            abortControllersBySession: { ...restControllers, [sessionId]: controller },
          };
        });
        // skipFetch: only sets activeSessionId, doesn't touch
        // messagesBySession — the user message + empty answer bubble
        // above stay as they are.
        await get().selectSession(sessionId, { skipFetch: true });
      }

      // A file/image (if any) was already uploaded + resolved in the
      // composer AT ATTACH TIME (no longer at send time — see
      // chat-interface.tsx::handleAttachmentsSelected), so here it only
      // needs to be patched directly into the user message bubble, no
      // upload call needed.
      if (attachments.length > 0) {
        set((state) => ({
          messagesBySession: {
            ...state.messagesBySession,
            [sessionId]: (state.messagesBySession[sessionId] ?? []).map((m) =>
              m.id === userMessage.id ? { ...m, attachments } : m,
            ),
          },
        }));
      }

// The BE just called touchSession() (updating updatedAt = now) right
      // when it saved the user message — mirrored exactly on the FE:
      // moves the session to the top of chatHistory right at send time,
      // without waiting for the AI to finish answering. Preserves the
      // relative order of every other session (both pinned and
      // unpinned).
      set((state) => {
        const index = state.chatHistory.findIndex(
          (chat) => chat.id === sessionId,
        );
        if (index <= 0) return state;

        const target = state.chatHistory[index];
        const rest = state.chatHistory.filter((chat) => chat.id !== sessionId);
        return { chatHistory: [target, ...rest] };
      });

      // The temporary name (the question's first few words) is just a
      // placeholder — the first title_chunk token will REPLACE it (not
      // append to it), later tokens then append, creating a typing-out
      // effect for the session's name.
      let titleStarted = false;

      const thinkingLevelId = useThinkingLevelStore.getState().selectedId;

      // previewUrl is only for the FE to show an image thumbnail in the
      // just-sent bubble (a local blob URL) — the BE doesn't declare this
      // field, and ValidationPipe has forbidNonWhitelisted enabled, so
      // sending `attachments` as-is (with previewUrl still in it) would
      // get a 400. The local `attachments` (already set on the message
      // above) still keeps previewUrl for rendering, only the outgoing
      // payload is the filtered version.
      const networkAttachments = attachments?.map(
        ({ previewUrl, ...rest }) => rest,
      );

      await chatService.sendMessageStream(sessionId, trimmed, thinkingLevelId, {
        onStatus: (text) => {
          showingStatusPlaceholder = true;
          set((state) => ({
            messagesBySession: {
              ...state.messagesBySession,
              [sessionId]: (state.messagesBySession[sessionId] ?? []).map((m) =>
                m.id === botMessageId
                  ? { ...m, content: text, isStatusPlaceholder: true }
                  : m,
              ),
            },
          }));
        },
        onCitations: (citations: Citation[]) => {
          set((state) => ({
            messagesBySession: {
              ...state.messagesBySession,
              [sessionId]: (state.messagesBySession[sessionId] ?? []).map((m) =>
                m.id === botMessageId
                  ? { ...m, citations: citations.length ? citations : undefined }
                  : m,
              ),
            },
          }));
        },
        // Patches the staging objectKey (from attach time) with the
        // committed objectKey the BE just returned (see
        // chat-messages.service.ts) — the array order is preserved
        // (commitAttachments moves them sequentially in the exact order
        // sent), so matching by index against the local `attachments` is
        // enough, no need to compare the old objectKey. Keeps previewUrl
        // (a local blob) from the old attachment since the commit
        // response knows nothing about that concept (only the FE uses it
        // to show an image thumbnail right at send time, see
        // AttachmentPayload).
        onAttachments: (committedAttachments) => {
          set((state) => ({
            messagesBySession: {
              ...state.messagesBySession,
              [sessionId]: (state.messagesBySession[sessionId] ?? []).map((m) =>
                m.id === userMessage.id
                  ? {
                      ...m,
                      attachments: committedAttachments.map((a, i) => ({
                        ...a,
                        previewUrl: m.attachments?.[i]?.previewUrl,
                      })),
                    }
                  : m,
              ),
            },
          }));
        },
        onChunk: (chunk) => {
          const replacePlaceholder = showingStatusPlaceholder;
          showingStatusPlaceholder = false;
          set((state) => ({
            messagesBySession: {
              ...state.messagesBySession,
              [sessionId]: (state.messagesBySession[sessionId] ?? []).map((m) =>
                m.id === botMessageId
                  ? {
                      ...m,
                      content: (replacePlaceholder ? "" : m.content) + chunk,
                      isStatusPlaceholder: false,
                    }
                  : m,
              ),
            },
          }));
        },
        onMessageSaved: ({
          messageId,
          status,
          language,
          practiceArea,
          lawyers,
          bookingDraft,
          links,
        }) => {
          // The answer is complete once it is saved. The response stays open
          // a little longer for a new session's title, which only the chat
          // list waits for; the controller stays until it closes.
          set((state) => {
            const { [sessionId]: _g, ...restGenerating } =
              state.generatingSessionIds;
            return {
              generatingSessionIds: restGenerating,
              messagesBySession: {
                ...state.messagesBySession,
                [sessionId]: (state.messagesBySession[sessionId] ?? []).map(
                  (m) =>
                    m.id === botMessageId
                      ? {
                          ...m,
                          id: messageId,
                          status,
                          language: language ?? undefined,
                          practiceArea,
                          lawyers,
                          bookingDraft,
                          links,
                        }
                      : m,
                ),
              },
            };
          });
        },
        onTitleChunk: (chunk) => {
          if (!isNewSession) return;
          set((state) => ({
            chatHistory: state.chatHistory.map((chat) =>
              chat.id === sessionId
                ? { ...chat, title: titleStarted ? chat.title + chunk : chunk }
                : chat,
            ),
          }));
          titleStarted = true;
        },
        onTitleDone: (title) => {
          if (!isNewSession) return;
          set((state) => ({
            chatHistory: state.chatHistory.map((chat) =>
              chat.id === sessionId ? { ...chat, title } : chat,
            ),
          }));
        },
        onError: (message) => {
          set({
            error: message || t("chat.sendMessageError"),
          });
        },
      }, controller.signal, networkAttachments);
    } catch (err: unknown) {
      // The user actively clicked the Stop button — not an error, no
      // banner shown.
      if (err instanceof DOMException && err.name === "AbortError") {
        // Stopped before any real content chunk arrived yet (the bubble
        // is still showing temporary status text like "Đang đọc tệp đính
        // kèm..." with a spinner) — cleans it up so no text/spinner is
        // left stuck forever, since isGenerating turns off but
        // isStatusPlaceholder would otherwise stay true forever.
        if (showingStatusPlaceholder) {
          set((state) => ({
            messagesBySession: {
              ...state.messagesBySession,
              [sessionId]: (state.messagesBySession[sessionId] ?? []).map(
                (m) =>
                  m.id === botMessageId
                    ? { ...m, content: "", isStatusPlaceholder: false }
                    : m,
              ),
            },
          }));
        }
        return;
      }
      logStoreError("Lỗi khi gửi tin nhắn", err);
      set({
        error: getApiErrorMessage(err) || t("chat.sendMessageError"),
      });
    } finally {
      set((state) => {
        // A question sent while this response was still closing (after its
        // answer was saved) has its own controller: leave its state alone.
        if (state.abortControllersBySession[sessionId] !== controller) {
          return {};
        }
        const { [sessionId]: _c, ...restControllers } =
          state.abortControllersBySession;
        const { [sessionId]: _g, ...restGenerating } =
          state.generatingSessionIds;
        return {
          abortControllersBySession: restControllers,
          generatingSessionIds: restGenerating,
        };
      });
    }
  },

  setMessageFeedback: (sessionId, messageId, feedback) => {
    set((state) => ({
      messagesBySession: {
        ...state.messagesBySession,
        [sessionId]: (state.messagesBySession[sessionId] ?? []).map((m) =>
          m.id === messageId ? { ...m, feedback } : m,
        ),
      },
    }));
  },

  stopGenerating: (sessionId) => {
    get().abortControllersBySession[sessionId]?.abort();
  },
}));
