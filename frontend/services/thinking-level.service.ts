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

// --- Admin CRUD (admin/thinking-levels) -----------------------------------

export async function getAllThinkingLevels(): Promise<ThinkingLevelOption[]> {
  const response = await apiClient.get<ApiEnvelope<ThinkingLevelOption[]>>(
    "/admin/thinking-levels",
  );
  return response.data.data;
}

export interface CreateThinkingLevelInput {
  key: string;
  labelVi: string;
  labelEn: string;
  thinkingBudget: number;
  maxOutputTokens: number;
  sortOrder?: number;
  isDefault?: boolean;
  promptGuidance?: string;
}

export async function createThinkingLevel(
  input: CreateThinkingLevelInput,
): Promise<ThinkingLevelOption> {
  const response = await apiClient.post<ApiEnvelope<ThinkingLevelOption>>(
    "/admin/thinking-levels",
    input,
  );
  return response.data.data;
}

export interface UpdateThinkingLevelInput {
  labelVi?: string;
  labelEn?: string;
  thinkingBudget?: number;
  maxOutputTokens?: number;
  sortOrder?: number;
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
