import { create } from "zustand";

// "Tư vấn ngay" and "Đặt lịch hẹn" are shown on the public pages before
// they exist (phase2-data-model.md §8, steps 3–6); they open this notice
// (components/site/coming-soon-dialog.tsx) instead.
export type ComingSoonFeature = "instant" | "booking";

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
