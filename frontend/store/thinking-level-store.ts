import { create } from "zustand";
import { persist } from "zustand/middleware";
import * as thinkingLevelService from "@/services/thinking-level.service";
import type { ThinkingLevelOption } from "@/types/chat";

interface ThinkingLevelState {
  options: ThinkingLevelOption[];
  // Chỉ persist đúng id đã chọn — KHÔNG persist `options`, vì admin có thể
  // thêm/sửa/xoá mức bất cứ lúc nào, danh sách phải luôn lấy mới từ API,
  // không được tin vào bản cache cũ trong localStorage.
  selectedId: number | null;
  hasFetched: boolean;
  fetchOptions: () => Promise<void>;
  setSelectedId: (id: number) => void;
}

// Tách store riêng (không gộp vào chat-store) vì đây là preference của
// người dùng trên máy này — nhớ qua các phiên chat, không phải state của 1
// cuộc trò chuyện cụ thể.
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

          // selectedId lưu từ trước có thể đã bị admin vô hiệu hoá/xoá — rơi
          // về mức mặc định (hoặc mức đầu tiên) nếu không còn khớp mức nào
          // đang active.
          const current = get().selectedId;
          const stillValid = options.some((o) => o.id === current);
          if (!stillValid) {
            const fallback =
              options.find((o) => o.isDefault) ?? options[0] ?? null;
            set({ selectedId: fallback?.id ?? null });
          }
        } catch {
          // Không có mức nào để chọn (lỗi mạng/BE) — giữ nguyên state hiện
          // tại, composer tự ẩn bộ chọn nếu options rỗng.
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
