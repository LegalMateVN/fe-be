import { create } from "zustand";

// "Tư vấn ngay" is shown on the public pages before it exists
// (phase2-data-model.md §8, steps 4–6); it opens this notice
// (components/site/coming-soon-dialog.tsx) instead.
export type ComingSoonFeature = "instant";

interface ComingSoonState {
  feature: ComingSoonFeature | null;
  show: (feature: ComingSoonFeature) => void;
  hide: () => void;
}

export const useComingSoonStore = create<ComingSoonState>((set) => ({
  feature: null,
  show: (feature) => set({ feature }),
  hide: () => set({ feature: null }),
}));
