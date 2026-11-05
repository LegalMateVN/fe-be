import { create } from "zustand";
import { logStoreError } from "@/lib/api-error";
import { getPracticeAreas } from "@/services/practice-area.service";
import type { PracticeArea } from "@/types/practice-area";

// The public list of active practice areas, shared by the site header's
// "Lĩnh vực" menu and the home page filters — fetched once per page load.
interface PracticeAreaState {
  areas: PracticeArea[] | null;
  fetchAreas: () => Promise<void>;
}

let inFlight: Promise<void> | null = null;

export const usePracticeAreaStore = create<PracticeAreaState>((set, get) => ({
  areas: null,
  fetchAreas: () => {
    if (get().areas !== null) return Promise.resolve();
    inFlight ??= getPracticeAreas()
      .then((areas) => set({ areas }))
      .catch((err) => {
        logStoreError("Lỗi lấy danh sách lĩnh vực", err);
        set({ areas: [] });
      })
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  },
}));
