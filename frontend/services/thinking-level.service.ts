import { apiClient, type ApiEnvelope } from "./api-client";
import type { ThinkingLevelOption } from "@/types/chat";

// Public — dùng cho bộ chọn ở composer, chỉ trả mức đang bật.
export async function getActiveThinkingLevels(): Promise<
  ThinkingLevelOption[]
> {
  const response =
    await apiClient.get<ApiEnvelope<ThinkingLevelOption[]>>(
      "/thinking-levels",
    );
  return response.data.data;
}

// --- Admin: sửa/ẩn (không còn tạo mới) — admin/thinking-levels ------------

export async function getAllThinkingLevels(): Promise<ThinkingLevelOption[]> {
  const response = await apiClient.get<ApiEnvelope<ThinkingLevelOption[]>>(
    "/admin/thinking-levels",
  );
  return response.data.data;
}

// Không còn tạo mới mức độ suy nghĩ qua UI/API — số mức cố định, admin chỉ
// sửa mức có sẵn (xem admin/thinking-levels/page.tsx).
export interface UpdateThinkingLevelInput {
  labelVi?: string;
  labelEn?: string;
  // KHÔNG còn thinkingBudget — backend tự tính = nửa maxOutputTokens (xem
  // ThinkingLevelService.update bên BE), admin không rành khái niệm token
  // "suy nghĩ" nên bỏ hẳn khỏi bề mặt admin chỉnh được.
  maxOutputTokens?: number;
  isDefault?: boolean;
  isActive?: boolean;
  promptGuidance?: string;
}

export async function updateThinkingLevel(
  id: number,
  input: UpdateThinkingLevelInput,
): Promise<ThinkingLevelOption> {
  const response = await apiClient.patch<ApiEnvelope<ThinkingLevelOption>>(
    `/admin/thinking-levels/${id}`,
    input,
  );
  return response.data.data;
}

export async function deleteThinkingLevel(id: number): Promise<void> {
  await apiClient.delete(`/admin/thinking-levels/${id}`);
}
