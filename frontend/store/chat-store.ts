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

// Key tạm cho messagesBySession/generatingSessionIds/abortControllersBySession
// khi CHƯA có session nào được chọn (activeSessionId === null, màn hình
// "cuộc trò chuyện mới" trước khi gõ tin đầu tiên). 0 không trùng id thật
// (BE auto-increment từ 1) lẫn id nháp (luôn âm, xem createNewSession).
// Export để chat-interface.tsx dùng cùng key khi activeSessionId là null.
export const NEW_SESSION_KEY = 0;

interface ChatState {
  // Theo session id (id thật dương, id nháp âm, hoặc NEW_SESSION_KEY) —
  // KHÔNG dùng 1 mảng phẳng chung nữa. Lý do giống hệt `drafts` bên dưới:
  // ChatInterface unmount/remount mỗi lần đổi route, và ngoài ra
  // selectSession() còn có thể ghi đè state của session KHÁC session đang
  // stream (xem sendMessage) — tách theo key mới giữ đúng nội dung/trạng
  // thái đang chảy của từng session độc lập với session nào đang hiển thị.
  messagesBySession: Record<number, Message[]>;
  chatHistory: ChatHistoryItem[];
  activeSessionId: number | null;
  // Chỉ còn ý nghĩa "đang fetch lịch sử tin nhắn" (trong selectSession) —
  // KHÔNG dùng cho "đang sinh câu trả lời" nữa (xem generatingSessionIds),
  // vì trước đây dùng chung 1 cờ khiến chuyển session giữa lúc AI đang trả
  // lời làm mất chỉ báo "đang suy nghĩ" của session cũ.
  isLoading: boolean;
  // Session nào đang có 1 lượt sendMessage stream dở (khoá theo id, không
  // phải theo session đang hiển thị) — dùng để: (1) hiện lại đúng chỉ báo
  // "đang suy nghĩ"/nút Dừng khi quay lại session đó, (2) hiện dot nhấp
  // nháy ở sidebar cho các session đang chạy ngầm.
  generatingSessionIds: Record<number, true>;
  error: string | null;
  // Lazy loading lịch sử chat: cursor để lấy trang cũ hơn tiếp theo (null =
  // đã lấy tới message đầu tiên của session, không còn gì để load thêm).
  messagesCursor: string | null;
  isLoadingMoreMessages: boolean;
  // Lazy loading danh sách session KHÔNG GHIM ở sidebar — session ghim luôn
  // tải đủ (xem fetchSessions). null = đã lấy tới session không ghim cũ
  // nhất, không còn gì để load thêm.
  sessionsCursor: string | null;
  isLoadingMoreSessions: boolean;
  // Controller của từng lượt gửi đang chạy, theo session id — cho phép
  // nhiều session cùng stream song song (gửi ở A rồi chuyển qua B gửi
  // tiếp), và nút Dừng chỉ huỷ đúng session đang xem.
  abortControllersBySession: Record<number, AbortController>;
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
      // Không cursor -> session ghim (đủ) + trang đầu session không ghim
      // (lazy-load, xem loadOlderSessions). Gọi lại mỗi lần mount/remount
      // (không chỉ lần đầu) nên LUÔN thay hẳn phần "đã tải" bằng trang đầu
      // mới nhất — nếu người dùng đang cuộn dở nhiều trang, quay lại từ đầu
      // là hành vi chấp nhận được (giống loadOlderMessages reset mỗi lần mở
      // lại session khác).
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
        // fetchSessions() chạy lại MỖI LẦN chuyển session (ChatInterface
        // remount theo route /sessions/[id]), không chỉ lúc mount đầu —
        // nếu dùng thẳng thứ tự `history` từ BE thì vị trí "lên đầu danh
        // sách" mà sendMessage() đưa lên lúc gửi (xem khối reorder trong
        // sendMessage) sẽ bị ghi đè ngay ở lần fetch kế tiếp, dù session đó
        // vẫn đang stream dở — nhìn như đang chạy mà tự tụt xuống. Ghim lại
        // NGAY ĐÂY, mỗi lần fetch, để tự "chữa lành" bất kể remount bao
        // nhiêu lần trong lúc còn generate.
        const generating = history.filter(
          (chat) => state.generatingSessionIds[chat.id],
        );
        const rest = history.filter(
          (chat) => !state.generatingSessionIds[chat.id],
        );
        return { chatHistory: [...drafts, ...generating, ...rest] };
      });
      set({ sessionsCursor: page.nextCursor });
      // Chỉ nạp danh sách cho sidebar — KHÔNG tự chọn session nào ở đây nữa.
      // Session nào đang active giờ do URL quyết định (xem effect đồng bộ
      // URL <-> store trong ChatInterface), tránh việc reload luôn nhảy về
      // session đầu danh sách bất kể đang xem session nào.
    } catch (err) {
      logStoreError("Lỗi lấy danh sách chat", err);
    }
  },

  // Cuộn xuống ĐÁY sidebar gọi hàm này để lấy tiếp trang session KHÔNG GHIM
  // cũ hơn — nối vào CUỐI chatHistory (giữ nguyên phần ghim + phần đã tải),
  // mirror loadOlderMessages ở khung tin nhắn.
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

    // Session này đang có 1 lượt trả lời chạy ngầm (user rời đi rồi quay
    // lại) — messagesBySession[id] đang được SSE handler của sendMessage
    // cập nhật sống, fetch lại lịch sử lúc này có thể trả về dữ liệu
    // thiếu/cũ hơn (BE chưa lưu xong), ghi đè sẽ làm mất phần đang stream.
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

    // Xoá session lúc vẫn đang stream dở — huỷ luôn request đang chạy,
    // tránh nó tiếp tục ghi vào messagesBySession[id] sau khi đã xoá.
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

    // Xoá đúng session đang mở -> mở 1 cuộc trò chuyện MỚI (đồng nhất với nút
    // "Cuộc trò chuyện mới", xem handleNewConversation trong chat-interface.tsx),
    // KHÔNG nhảy sang session đầu danh sách còn lại — trước đây làm vậy khiến
    // người dùng bất ngờ thấy nội dung 1 cuộc trò chuyện cũ khác ngay sau khi
    // vừa bấm xoá.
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
    // Key tạm cho state theo-session trước khi biết id thật (session mới
    // hoặc phiên nháp) — migrate sang id thật ngay khi createSession xong,
    // xem khối `isNewSession` bên dưới.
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
    // Bong bóng AI đang hiện text trạng thái tạm (vd "Đang đọc tệp đính
    // kèm...") thay vì nội dung câu trả lời thật — chunk ĐẦU TIÊN nhận về
    // phải THAY THẾ (không nối thêm) text tạm này. Khai báo NGOÀI try để
    // catch (xử lý AbortError khi bấm Dừng) cũng đọc được.
    let showingStatusPlaceholder = false;

    try {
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
        // skipFetch: chỉ set activeSessionId, không đụng messagesBySession —
        // user message + bong bóng trả lời rỗng ở trên vẫn còn nguyên.
        await get().selectSession(sessionId, { skipFetch: true });
      }

      // File/ảnh (nếu có) đã upload + resolve sẵn ở composer LÚC ĐÍNH KÈM
      // (không phải lúc gửi nữa — xem chat-interface.tsx::handleAttachmentsSelected),
      // nên ở đây chỉ cần patch thẳng vào bong bóng user message, không cần
      // gọi upload nào cả.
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

      const thinkingLevelId = useThinkingLevelStore.getState().selectedId;

      // previewUrl chỉ để FE hiện thumbnail ảnh trong bong bóng vừa gửi
      // (blob URL cục bộ) — BE không khai báo field này, ValidationPipe bật
      // forbidNonWhitelisted nên gửi nguyên `attachments` (còn previewUrl) sẽ
      // bị 400. `attachments` local (đã set vào message ở trên) vẫn giữ
      // previewUrl để render, chỉ payload gửi đi là bản đã lọc.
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
        // Patch objectKey staging (lúc đính kèm) bằng objectKey đã commit BE
        // vừa trả về (xem chat-messages.service.ts) — thứ tự mảng giữ nguyên
        // (commitAttachments move tuần tự theo đúng thứ tự gửi lên) nên khớp
        // theo index với `attachments` cục bộ là đủ, không cần so objectKey
        // cũ. Giữ lại previewUrl (blob cục bộ) từ attachment cũ vì response
        // commit không biết khái niệm này (chỉ FE dùng để hiện thumbnail ảnh
        // ngay lúc gửi, xem AttachmentPayload).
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
        onMessageSaved: (messageId, status, language) => {
          set((state) => ({
            messagesBySession: {
              ...state.messagesBySession,
              [sessionId]: (state.messagesBySession[sessionId] ?? []).map((m) =>
                m.id === botMessageId
                  ? { ...m, id: messageId, status, language: language ?? undefined }
                  : m,
              ),
            },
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
      }, controller.signal, networkAttachments);
    } catch (err: unknown) {
      // Người dùng chủ động bấm nút Dừng — không phải lỗi, không hiện banner.
      if (err instanceof DOMException && err.name === "AbortError") {
        // Bị dừng khi CHƯA có chunk nội dung thật nào (bong bóng vẫn đang
        // hiện text trạng thái tạm như "Đang đọc tệp đính kèm..." kèm
        // spinner) — dọn sạch, không để lại text/spinner treo vĩnh viễn vì
        // isGenerating tắt nhưng isStatusPlaceholder vẫn còn true mãi.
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

  stopGenerating: (sessionId) => {
    get().abortControllersBySession[sessionId]?.abort();
  },
}));
