import { create } from "zustand";
import * as chatService from "@/services/chat.service";
import type { ChatHistoryItem, ChatMessageDto, Message } from "@/types/chat";

interface ChatState {
  messages: Message[];
  chatHistory: ChatHistoryItem[];
  activeSessionId: number | null;
  isLoading: boolean;
  error: string | null;

  fetchSessions: () => Promise<void>;
  selectSession: (
    id: number | null,
    opts?: { skipFetch?: boolean },
  ) => Promise<void>;
  createNewSession: () => void;
  togglePin: (id: number) => Promise<void>;
  renameSession: (id: number, title: string) => Promise<void>;
  deleteSession: (id: number) => Promise<void>;
  sendMessage: (text: string) => Promise<void>;
}

const now = () => new Date().toLocaleTimeString();

const welcomeMessage = (content: string): Message => ({
  id: `welcome-${Date.now()}`,
  role: "assistant",
  content,
  timestamp: now(),
});

const toMessage = (dto: ChatMessageDto, index: number): Message => ({
  id: dto.id ?? dto._id ?? `msg-${index}-${Date.now()}`,
  role: dto.role,
  content: dto.content,
  timestamp: dto.createdAt ? new Date(dto.createdAt).toLocaleTimeString() : now(),
});

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [
    {
      id: 1,
      role: "assistant",
      content:
        "Xin chào! Tôi là AI Legal Chatbot. Tôi có thể giúp gì cho bạn về các vấn đề pháp lý hôm nay?",
      timestamp: now(),
    },
  ],
  chatHistory: [],
  activeSessionId: null,
  isLoading: false,
  error: null,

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

      const current = get().activeSessionId;
      const nextId =
        current !== null && current < 0
          ? current
          : sessions.length > 0
            ? sessions[0].id
            : null;

      await get().selectSession(nextId);
    } catch (err) {
      console.error("Lỗi lấy danh sách chat:", err);
    }
  },

  selectSession: async (id, opts = {}) => {
    set({ activeSessionId: id });

    if (opts.skipFetch) return;

    if (!id || id < 0) {
      set({
        messages: [
          welcomeMessage(
            "Xin chào! Đây là phiên chat mới. Tôi có thể giúp gì cho bạn?",
          ),
        ],
      });
      return;
    }

    set({ isLoading: true });
    try {
      const dtos = await chatService.getMessages(id);
      set({
        messages:
          dtos.length > 0
            ? dtos.map(toMessage)
            : [
                welcomeMessage(
                  "Xin chào! Tôi có thể giúp gì cho bạn trong cuộc trò chuyện này?",
                ),
              ],
      });
    } catch (err) {
      console.error("Lỗi lấy lịch sử tin nhắn:", err);
      set({ messages: [] });
    } finally {
      set({ isLoading: false });
    }
  },

  createNewSession: () => {
    const draftId = -Date.now();
    set((state) => ({
      chatHistory: [
        { id: draftId, title: "Cuộc trò chuyện mới" },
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
      console.error("Lỗi khi ghim phiên chat:", err);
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
      console.error("Lỗi khi đổi tên phiên chat:", err);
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

    set({ chatHistory: nextHistory });

    if (wasActive) {
      const nextId = nextHistory.length > 0 ? nextHistory[0].id : null;
      await get().selectSession(nextId);
    }

    if (id < 0) return; // phiên nháp — chưa có gì trên BE để xoá

    try {
      await chatService.deleteSession(id);
    } catch (err) {
      console.error("Lỗi khi xoá phiên chat:", err);
      set((state) => {
        const restored = [...state.chatHistory];
        restored.splice(index, 0, removed);
        return { chatHistory: restored };
      });
    }
  },

  sendMessage: async (text) => {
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

    set((state) => ({
      messages: [...state.messages, userMessage, botMessage],
      isLoading: true,
      error: null,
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

      // Tên tạm (vài từ đầu câu hỏi) chỉ là placeholder — token đầu tiên của
      // title_chunk sẽ THAY THẾ nó (không phải nối thêm), các token sau đó
      // mới nối tiếp, tạo hiệu ứng gõ dần cho tên phiên chat.
      let titleStarted = false;

      await chatService.sendMessageStream(sessionId, trimmed, {
        onChunk: (chunk) => {
          set((state) => ({
            messages: state.messages.map((m) =>
              m.id === botMessageId ? { ...m, content: m.content + chunk } : m,
            ),
          }));
        },
        onMessageSaved: (messageId) => {
          set((state) => ({
            messages: state.messages.map((m) =>
              m.id === botMessageId ? { ...m, id: messageId } : m,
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
            error: message || "Lỗi mạng: Không thể gửi tin nhắn đến máy chủ.",
          });
        },
      });
    } catch (err: any) {
      console.error("Lỗi khi gửi tin nhắn:", err);
      set({
        error:
          err.response?.data?.message ||
          err.message ||
          "Lỗi mạng: Không thể gửi tin nhắn đến máy chủ.",
      });
    } finally {
      set({ isLoading: false });
    }
  },
}));
