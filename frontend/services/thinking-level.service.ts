import { apiClient, type ApiEnvelope } from "./api-client";
import type { ResponseStyle, ThinkingLevelOption } from "@/types/chat";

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
  // Trần TỔNG token AN TOÀN — thinking_config bên AI service luôn AUTOMATIC,
  // không còn thinkingBudget để admin chỉnh (đã bỏ hẳn, xem
  // ThinkingLevelService bên BE).
  maxOutputTokens?: number;
  // Số từ mục tiêu cho câu trả lời, độc lập với maxOutputTokens.
  targetWords?: number;
  isDefault?: boolean;
  isActive?: boolean;
  // Phong cách trả lời — ENUM cố định, thay cho promptGuidance (text tự do)
  // trước đây.
  styleKey?: ResponseStyle;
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
