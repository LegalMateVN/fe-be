import { create } from "zustand";
import { useAuthStore } from "@/store/auth-store";

// The floating AI assistant on public pages (components/chat-widget.tsx).
// It renders the same ChatInterface as /assistant, but must not touch the
// page URL, so the "route" it shows lives here instead: sessionSlug plays
// the role of the [slug] in /assistant/sessions/[slug] (undefined = the
// new-conversation screen, like /assistant). Everything else — messages,
// drafts, in-flight streams — stays in chat-store and is shared with the
// full page, which is why "expand" can open the exact same conversation.
//
// The admin area also shows it over its whole content area
// (components/assistant-overlay.tsx): `isExpanded`. Only one
// of the two is ever open, and both show `sessionSlug`.
interface ChatWidgetState {
  isOpen: boolean;
  isExpanded: boolean;
  sessionSlug: string | undefined;
  // A question to send as soon as the widget's ChatInterface mounts (see
  // ask), taken with takePendingPrompt so it's sent exactly once.
  pendingPrompt: string | null;
  // Bumped to remount the widget's ChatInterface, which is where a pending
  // prompt gets picked up.
  mountKey: number;
  open: () => void;
  close: () => void;
  toggle: () => void;
  // The overlay: opening it closes the small panel.
  expand: () => void;
  collapse: () => void;
  toggleExpanded: () => void;
  setSessionSlug: (slug: string | undefined) => void;
  ask: (prompt: string) => void;
  takePendingPrompt: () => string | null;
}

export const useChatWidgetStore = create<ChatWidgetState>((set, get) => ({
  isOpen: false,
  isExpanded: false,
  sessionSlug: undefined,
  pendingPrompt: null,
  mountKey: 0,
  open: () => set({ isOpen: true, isExpanded: false }),
  close: () => set({ isOpen: false }),
  toggle: () =>
    set((state) => ({ isOpen: !state.isOpen, isExpanded: false })),
  expand: () => set({ isExpanded: true, isOpen: false }),
  collapse: () => set({ isExpanded: false }),
  toggleExpanded: () =>
    set((state) => ({ isExpanded: !state.isExpanded, isOpen: false })),
  setSessionSlug: (slug) => set({ sessionSlug: slug }),

  // Opens the widget on a new conversation and sends `prompt` there, e.g.
  // a suggested question on the home page. Guests only get the login
  // prompt — the question isn't kept for after they log in.
  ask: (prompt) => {
    const user = useAuthStore.getState().user;
    set((state) => ({
      isOpen: true,
      isExpanded: false,
      sessionSlug: undefined,
      pendingPrompt: user ? prompt : null,
      mountKey: state.mountKey + 1,
    }));
  },

  takePendingPrompt: () => {
    const prompt = get().pendingPrompt;
    if (prompt !== null) set({ pendingPrompt: null });
    return prompt;
  },
}));
