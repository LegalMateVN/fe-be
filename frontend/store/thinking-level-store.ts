import { create } from "zustand";
import { persist } from "zustand/middleware";
import * as thinkingLevelService from "@/services/thinking-level.service";
import type { ThinkingLevelOption } from "@/types/chat";

interface ThinkingLevelState {
  options: ThinkingLevelOption[];
  // Only persists the chosen id — does NOT persist `options`, since the
  // admin can add/edit/delete a level anytime, the list must always come
  // fresh from the API, never trusting a stale cache in localStorage.
  selectedId: number | null;
  hasFetched: boolean;
  fetchOptions: () => Promise<void>;
  setSelectedId: (id: number) => void;
}

// Kept as its own separate store (not merged into chat-store) since this
// is a preference of the user on this machine — remembered across chat
// sessions, not the state of one specific conversation.
export const useThinkingLevelStore = create<ThinkingLevelState>()(
  persist(
    (set, get) => ({
      options: [],
      selectedId: null,
      hasFetched: false,

      fetchOptions: async () => {
        try {
          const options = await thinkingLevelService.getActiveThinkingLevels();
          set({ options, hasFetched: true });

          // A previously saved selectedId may have been disabled/deleted
          // by the admin — falls back to the default level (or the first
          // one) if it no longer matches any currently active level.
          const current = get().selectedId;
          const stillValid = options.some((o) => o.id === current);
          if (!stillValid) {
            const fallback =
              options.find((o) => o.isDefault) ?? options[0] ?? null;
            set({ selectedId: fallback?.id ?? null });
          }
        } catch {
          // No level to choose from (network/BE error) — keep the
          // current state as-is, the composer hides the picker itself if
          // options is empty.
        }
      },

      setSelectedId: (id) => set({ selectedId: id }),
    }),
    {
      name: "thinking-level-storage",
      partialize: (state) => ({ selectedId: state.selectedId }),
    },
  ),
);
