import { create } from "zustand";
import * as documentService from "@/services/document.service";

const POLL_INTERVAL_MS = 3000;
const AUTO_DISMISS_MS = 4000;

export type ProcessingPhase = "processing" | "completed" | "failed";

export interface ProcessingDocument {
  id: number;
  title: string;
  phase: ProcessingPhase;
  totalChunks: number | null;
  processedChunks: number;
  errorMessage?: string;
}

interface DocumentProcessingState {
  items: Record<number, ProcessingDocument>;
  // Bắt đầu (hoặc tiếp tục) theo dõi 1 document đang ingest — an toàn khi
  // gọi nhiều lần cho cùng 1 id (ví dụ Documents page tự "self-heal" khi
  // load lại thấy document đang processing chưa được track).
  track: (id: number, title: string) => void;
  dismiss: (id: number) => void;
}

export const useDocumentProcessingStore = create<DocumentProcessingState>(
  (set, get) => ({
    items: {},

    track: (id, title) => {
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
                },
              },
            }));
            setTimeout(() => void poll(), POLL_INTERVAL_MS);
            return;
          }

          const phase: ProcessingPhase =
            document.ingestionStatus === "completed" ? "completed" : "failed";

          set((state) => ({
            items: {
              ...state.items,
              [id]: {
                id,
                title,
                phase,
                totalChunks: document.totalChunks,
                processedChunks: document.processedChunks,
                errorMessage: document.ingestionError ?? undefined,
              },
            },
          }));

          setTimeout(() => get().dismiss(id), AUTO_DISMISS_MS);
        } catch {
          // Lỗi mạng tạm thời khi poll — thử lại, không huỷ theo dõi.
          setTimeout(() => void poll(), POLL_INTERVAL_MS);
        }
      };

      void poll();
    },

    dismiss: (id) => {
      set((state) => {
        const next = { ...state.items };
        delete next[id];
        return { items: next };
      });
    },
  }),
);
