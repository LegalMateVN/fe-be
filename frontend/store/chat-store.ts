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
} from "@/types/chat";
import { translate } from "@/lib/i18n/translations";
import { useLocaleStore } from "@/store/locale-store";
import { useThinkingLevelStore } from "@/store/thinking-level-store";

function t(key: Parameters<typeof translate>[1]) {
  return translate(useLocaleStore.getState().locale, key);
}

interface ChatState {
  messages: Message[];
  chatHistory: ChatHistoryItem[];
  activeSessionId: number | null;
  isLoading: boolean;
  error: string | null;
  // Lazy loading lịch sử chat: cursor để lấy trang cũ hơn tiếp theo (null =
  // đã lấy tới message đầu tiên của session, không còn gì để load thêm).
  messagesCursor: string | null;
  isLoadingMoreMessages: boolean;
  // Controller của lượt gửi đang chạy — null khi không có request nào đang
  // stream. Dùng để huỷ (nút Dừng) mà không cần truyền signal qua nhiều lớp.
  abortController: AbortController | null;
  // Nội dung ô nhập CHƯA GỬI, key theo id session (id âm = phiên nháp chưa
  // lưu BE, "new" = chưa chọn session nào). Sống ở store (không phải
  // useState trong ChatInterface) vì mỗi lần chuyển route
  // "/" <-> "/sessions/[id]" là 1 page.tsx KHÁC nhau -> Next.js unmount hẳn
  // ChatInterface, mất sạch state cục bộ — chuyển session khác rồi quay lại
  // trước đây làm mất trắng chữ đang gõ dở. Store là module-level, sống
  // xuyên suốt các lần mount/unmount đó.
  drafts: Record<string, string>;
  // File đính kèm ĐANG SOẠN (chưa gửi), cùng key với `drafts` — tách map
  // riêng thay vì gộp chung 1 object với text để không phải sửa lại API
  // setDraft(key, text) đã có (chỉ đổi text). Xem ComposerAttachment.
  draftAttachments: Record<string, ComposerAttachment[]>;

  fetchSessions: () => Promise<void>;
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
  stopGenerating: () => void;
}

const now = () => new Date().toLocaleTimeString();

const toMessage = (dto: ChatMessageDto, index: number): Message => ({
  id: dto.id ?? dto._id ?? `msg-${index}-${Date.now()}`,
  role: dto.role,
  content: dto.content,
  timestamp: dto.createdAt ? new Date(dto.createdAt).toLocaleTimeString() : now(),
  citations: dto.citations ?? undefined,
  language: dto.language ?? undefined,
  attachments: dto.attachments ?? undefined,
});

export const useChatStore = create<ChatState>((set, get) => ({
  // Màn hình "cuộc trò chuyện mới" (chưa có tin nhắn) tự hiện lời chào riêng
  // ở page.tsx khi messages rỗng — không cần bịa 1 message giả làm việc đó.
  messages: [],
  chatHistory: [],
  activeSessionId: null,
  isLoading: false,
  error: null,
  messagesCursor: null,
  isLoadingMoreMessages: false,
  abortController: null,
  drafts: {},
  draftAttachments: {},

  setDraft: (key, text) => {
    set((state) => {
      // Rỗng thì xoá hẳn key thay vì lưu chuỗi rỗng — tránh object `drafts`
      // phình to vô hạn qua nhiều session đã gửi/xoá.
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
      const sessions = await chatService.getSessions();
      const history: ChatHistoryItem[] = sessions.map((s) => ({
        id: s.id,
        title: s.title,
        isPinned: s.isPinned,
      }));

      set((state) => ({
        chatHistory: [
          ...state.chatHistory.filter((chat) => chat.id < 0),
          ...history,
        ],
      }));
      // Chỉ nạp danh sách cho sidebar — KHÔNG tự chọn session nào ở đây nữa.
      // Session nào đang active giờ do URL quyết định (xem effect đồng bộ
      // URL <-> store trong ChatInterface), tránh việc reload luôn nhảy về
      // session đầu danh sách bất kể đang xem session nào.
    } catch (err) {
      logStoreError("Lỗi lấy danh sách chat", err);
    }
  },

  selectSession: async (id, opts = {}) => {
    set({ activeSessionId: id });

    if (opts.skipFetch) return;

    if (!id || id < 0) {
      set({ messages: [], messagesCursor: null });
      return;
    }

    set({ isLoading: true, messagesCursor: null });
    try {
      const page = await chatService.getMessages(id);
      set({
        messages: page.messages.map(toMessage),
        messagesCursor: page.nextCursor,
      });
    } catch (err) {
      logStoreError("Lỗi lấy lịch sử tin nhắn", err);
      set({ messages: [], messagesCursor: null });
    } finally {
      set({ isLoading: false });
    }
  },

  // Cuộn lên đầu khung chat gọi hàm này để lấy tiếp trang cũ hơn — chèn vào
  // ĐẦU mảng messages (giữ thứ tự cũ->mới), page.tsx tự bù lại scroll offset
  // sau khi DOM cập nhật để không bị giật màn hình.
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
        messages: [...page.messages.map(toMessage), ...state.messages],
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
      // Rollback nếu BE từ chối/lỗi mạng.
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

    set((state) => {
      const { [String(id)]: _omit, ...restDrafts } = state.drafts;
      const { [String(id)]: _omitAtt, ...restDraftAttachments } =
        state.draftAttachments;
      return {
        chatHistory: nextHistory,
        drafts: restDrafts,
        draftAttachments: restDraftAttachments,
      };
    });

    if (wasActive) {
      const nextId = nextHistory.length > 0 ? nextHistory[0].id : null;
      await get().selectSession(nextId);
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

    // Optimistic: chèn ngay item đang kéo vào đúng vị trí mới trong danh
    // sách hiện tại (giữa prevId và nextId), UI phản hồi ngay không cần đợi BE.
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
    // Bong bóng trả lời rỗng, sẽ được điền dần theo từng chunk SSE nhận về.
    const botMessageId = `bot-${Date.now()}`;
    const botMessage: Message = {
      id: botMessageId,
      role: "assistant",
      content: "",
      timestamp: now(),
    };

    const controller = new AbortController();

    set((state) => ({
      messages: [...state.messages, userMessage, botMessage],
      isLoading: true,
      error: null,
      abortController: controller,
    }));

    try {
      const draftId = get().activeSessionId;
      let sessionId = draftId;
      let isNewSession = false;

      // Chưa có session thật (lần đầu chat, hoặc đang ở phiên nháp) — tạo
      // session trên BE trước khi lưu tin nhắn.
      if (!sessionId || sessionId < 0) {
        isNewSession = true;

        const words = trimmed.split(" ");
        let title = words.slice(0, 6).join(" ");
        if (words.length > 6) title += "...";

        const newSession = await chatService.createSession(title);
        sessionId = newSession.id;

        set((state) => ({
          chatHistory:
            draftId && draftId < 0
              ? state.chatHistory.map((chat) =>
                  chat.id === draftId
                    ? { id: newSession.id, title: newSession.title }
                    : chat,
                )
              : [{ id: newSession.id, title: newSession.title }, ...state.chatHistory],
        }));
        // skipFetch: chỉ set activeSessionId, không đụng `messages` — user
        // message + bong bóng trả lời rỗng ở trên vẫn còn nguyên.
        await get().selectSession(sessionId, { skipFetch: true });
      }

      // File/ảnh (nếu có) đã upload + resolve sẵn ở composer LÚC ĐÍNH KÈM
      // (không phải lúc gửi nữa — xem chat-interface.tsx::handleAttachmentsSelected),
      // nên ở đây chỉ cần patch thẳng vào bong bóng user message, không cần
      // gọi upload nào cả.
      if (attachments.length > 0) {
        set((state) => ({
          messages: state.messages.map((m) =>
            m.id === userMessage.id ? { ...m, attachments } : m,
          ),
        }));
      }

// BE vừa touchSession() (cập nhật updatedAt = hiện tại) ngay khi lưu
      // tin nhắn user — phản ánh lại y hệt ở FE: đưa session lên đầu
      // chatHistory ngay lúc gửi, không đợi AI trả lời xong. Giữ nguyên thứ
      // tự tương đối của các session còn lại (cả ghim lẫn không ghim).
      set((state) => {
        const index = state.chatHistory.findIndex(
          (chat) => chat.id === sessionId,
        );
        if (index <= 0) return state;

        const target = state.chatHistory[index];
        const rest = state.chatHistory.filter((chat) => chat.id !== sessionId);
        return { chatHistory: [target, ...rest] };
      });

      // Tên tạm (vài từ đầu câu hỏi) chỉ là placeholder — token đầu tiên của
      // title_chunk sẽ THAY THẾ nó (không phải nối thêm), các token sau đó
      // mới nối tiếp, tạo hiệu ứng gõ dần cho tên phiên chat.
      let titleStarted = false;
      // Bong bóng AI đang hiện text trạng thái tạm (vd "Đang đọc tệp đính
      // kèm...") thay vì nội dung câu trả lời thật — chunk ĐẦU TIÊN nhận về
      // phải THAY THẾ (không nối thêm) text tạm này.
      let showingStatusPlaceholder = false;

      const thinkingLevelId = useThinkingLevelStore.getState().selectedId;

      await chatService.sendMessageStream(sessionId, trimmed, thinkingLevelId, {
        onStatus: (text) => {
          showingStatusPlaceholder = true;
          set((state) => ({
            messages: state.messages.map((m) =>
              m.id === botMessageId ? { ...m, content: text } : m,
            ),
          }));
        },
        onCitations: (citations: Citation[]) => {
          set((state) => ({
            messages: state.messages.map((m) =>
              m.id === botMessageId
                ? { ...m, citations: citations.length ? citations : undefined }
                : m,
            ),
          }));
        },
        onChunk: (chunk) => {
          const replacePlaceholder = showingStatusPlaceholder;
          showingStatusPlaceholder = false;
          set((state) => ({
            messages: state.messages.map((m) =>
              m.id === botMessageId
                ? { ...m, content: (replacePlaceholder ? "" : m.content) + chunk }
                : m,
            ),
          }));
        },
        onMessageSaved: (messageId, status, language) => {
          set((state) => ({
            messages: state.messages.map((m) =>
              m.id === botMessageId
                ? { ...m, id: messageId, status, language: language ?? undefined }
                : m,
            ),
          }));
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
      }, controller.signal, attachments);
    } catch (err: unknown) {
      // Người dùng chủ động bấm nút Dừng — không phải lỗi, không hiện banner.
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      logStoreError("Lỗi khi gửi tin nhắn", err);
      set({
        error: getApiErrorMessage(err) || t("chat.sendMessageError"),
      });
    } finally {
      set({ isLoading: false, abortController: null });
    }
  },

  stopGenerating: () => {
    get().abortController?.abort();
  },
}));
