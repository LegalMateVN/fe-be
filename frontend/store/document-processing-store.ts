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
  // Starts (or continues) tracking a document being ingested — safe to
  // call multiple times for the same id (e.g. the Documents page
  // "self-heals" on reload when it sees a processing document not yet
  // tracked). onSettled (if given) is called exactly once when the
  // document fully transitions to completed/failed — used to tell the
  // caller (e.g. the Documents table) to refetch, since this store only
  // updates its own state (serving the toast widget) and has no idea who
  // else cares about that document.
  track: (
    id: number,
    title: string,
    onSettled?: (phase: "completed" | "failed" | "cancelled") => void,
  ) => void;
  dismiss: (id: number) => void;
}

// The "when it's done" tracking callback isn't UI state (no re-render
// needed when set), so it's kept outside the Zustand store instead of
// stuffing a function into state.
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
        // Already dismissed while waiting — stop right here, don't
        // recreate the entry.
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
          // A temporary network error while polling — retry, don't
          // cancel tracking.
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
