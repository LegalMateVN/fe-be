import { create } from "zustand";
import { persist } from "zustand/middleware";

// Where the floating corner group sits: the AI assistant's launcher
// (components/chat-widget.tsx), the messages dock's launcher
// (components/messenger/chat-dock.tsx) and the admin's ingest progress
// cards (components/document-processing-widget.tsx). They live in the
// bottom-right corner and sit on whatever the page has there — the last
// page button of a pagination, a form's submit — so the reader can drag
// them anywhere (hooks/use-floating-corner.ts) and they all move together.
//
// `offset` is how far the group was moved from its corner, in px (x < 0
// is left, y < 0 is up). Kept per browser: it's about this screen.
export interface FloatingOffset {
  x: number;
  y: number;
}

interface FloatingCornerState {
  offset: FloatingOffset;
  // While a drag is on, every member follows the pointer without its
  // transition — not only the one held, or the others trail behind.
  isDragging: boolean;
  setOffset: (offset: FloatingOffset) => void;
  setDragging: (isDragging: boolean) => void;
}

export const useFloatingCornerStore = create<FloatingCornerState>()(
  persist(
    (set) => ({
      offset: { x: 0, y: 0 },
      isDragging: false,
      setOffset: (offset) => set({ offset }),
      setDragging: (isDragging) => set({ isDragging }),
    }),
    {
      name: "floating-corner",
      partialize: (state) => ({ offset: state.offset }),
    },
  ),
);
