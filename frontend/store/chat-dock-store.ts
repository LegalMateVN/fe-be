import { create } from "zustand";
import { useChatWidgetStore } from "@/store/chat-widget-store";

// The floating messages dock (components/messenger/chat-dock.tsx): a
// launcher in the corner of every page that opens a small window with the
// thread list in it, the way a chat app does.
//
// Which thread it is showing lives here rather than in the URL — the dock
// must not move the page the reader is on — so the window survives
// navigation: the layout remounts the component, the store keeps the
// window open on the same thread. Everything else (messages, read marks)
// already comes from the backend through realtime-store, so there is
// nothing else to carry.
interface ChatDockState {
  // Whether the window is on screen. The launcher is always there.
  isOpen: boolean;
  // The thread it is showing; null is the list.
  activeSlug: string | null;
  open: () => void;
  openThread: (slug: string) => void;
  // Out of the way, but remember where the reader was — what the
  // launcher, the chevron and "open the full page" all do.
  minimize: () => void;
  // Done with that conversation: the window comes back on the list.
  close: () => void;
  back: () => void;
  toggle: () => void;
}

export const useChatDockStore = create<ChatDockState>((set, get) => ({
  isOpen: false,
  activeSlug: null,

  // The AI assistant's panel sits in the same corner, so only one of the
  // two is ever open. The other direction is handled in the dock itself
  // (it watches the widget), which keeps the AI widget free of any
  // knowledge of the dock.
  open: () => {
    useChatWidgetStore.getState().close();
    set({ isOpen: true });
  },

  openThread: (slug) => {
    useChatWidgetStore.getState().close();
    set({ isOpen: true, activeSlug: slug });
  },

  minimize: () => set({ isOpen: false }),
  close: () => set({ isOpen: false, activeSlug: null }),
  back: () => set({ activeSlug: null }),
  toggle: () => (get().isOpen ? get().minimize() : get().open()),
}));
