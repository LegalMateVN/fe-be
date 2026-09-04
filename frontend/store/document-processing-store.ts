import { create } from "zustand";
import * as documentService from "@/services/document.service";

const POLL_INTERVAL_MS = 3000;
const AUTO_DISMISS_MS = 4000;

export type ProcessingPhase =
  | "processing"
  | "completed"
  | "failed"
  | "cancelled";

export interface ProcessingDocument {
  id: number;
  title: string;
  phase: ProcessingPhase;
  totalChunks: number | null;
  processedChunks: number;
  totalPages: number | null;
  processedPages: number;
  errorMessage?: string;
}

interface DocumentProcessingState {
  items: Record<number, ProcessingDocument>;
  // Bắt đầu (hoặc tiếp tục) theo dõi 1 document đang ingest — an toàn khi
  // gọi nhiều lần cho cùng 1 id (ví dụ Documents page tự "self-heal" khi
  // load lại thấy document đang processing chưa được track). onSettled (nếu
  // có) được gọi đúng 1 lần khi document chuyển hẳn sang completed/failed —
  // dùng để báo cho nơi gọi (vd bảng Documents) refetch, vì store này chỉ tự
  // cập nhật state của chính nó (đang phục vụ toast widget) chứ không biết
  // ai khác đang quan tâm tới document đó.
  track: (
    id: number,
    title: string,
    onSettled?: (phase: "completed" | "failed" | "cancelled") => void,
  ) => void;
  dismiss: (id: number) => void;
}

// Callback theo dõi "khi nào xong" không phải là state UI (không cần re-render
// khi set) nên giữ ngoài Zustand store thay vì nhét function vào state.
const settledCallbacks = new Map<
  number,
  (phase: "completed" | "failed" | "cancelled") => void
>();

export const useDocumentProcessingStore = create<DocumentProcessingState>(
  (set, get) => ({
    items: {},

    track: (id, title, onSettled) => {
      if (onSettled) settledCallbacks.set(id, onSettled);

      if (get().items[id]) return;

      set((state) => ({
        items: {
          ...state.items,
          [id]: {
            id,
            title,
            phase: "processing",
            totalChunks: null,
            processedChunks: 0,
            totalPages: null,
            processedPages: 0,
          },
        },
      }));

      const poll = async () => {
        // Đã bị dismiss trong lúc chờ — dừng luôn, khỏi tạo lại entry.
        if (!get().items[id]) return;

        try {
          const document = await documentService.getDocument(id);

          if (!get().items[id]) return;

          if (
            document.ingestionStatus === "pending" ||
            document.ingestionStatus === "processing"
          ) {
            set((state) => ({
              items: {
                ...state.items,
                [id]: {
                  ...state.items[id],
                  totalChunks: document.totalChunks,
                  processedChunks: document.processedChunks,
                  totalPages: document.totalPages,
                  processedPages: document.processedPages,
                },
              },
            }));
            setTimeout(() => void poll(), POLL_INTERVAL_MS);
            return;
          }

          const phase: ProcessingPhase =
            document.ingestionStatus === "completed"
              ? "completed"
              : document.ingestionStatus === "cancelled"
                ? "cancelled"
                : "failed";

          set((state) => ({
            items: {
              ...state.items,
              [id]: {
                id,
                title,
                phase,
                totalChunks: document.totalChunks,
                processedChunks: document.processedChunks,
                totalPages: document.totalPages,
                processedPages: document.processedPages,
                errorMessage: document.ingestionError ?? undefined,
              },
            },
          }));

          const settledCallback = settledCallbacks.get(id);
          settledCallbacks.delete(id);
          settledCallback?.(phase);

          setTimeout(() => get().dismiss(id), AUTO_DISMISS_MS);
        } catch {
          // Lỗi mạng tạm thời khi poll — thử lại, không huỷ theo dõi.
          setTimeout(() => void poll(), POLL_INTERVAL_MS);
        }
      };

      void poll();
    },

    dismiss: (id) => {
      settledCallbacks.delete(id);
      set((state) => {
        const next = { ...state.items };
        delete next[id];
        return { items: next };
      });
    },
  }),
);
