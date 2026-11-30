import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  GeminiThinkingLevel,
  ResponseStyle,
  ThinkingLevelOption,
} from "@/types/chat";

// Public — used by the composer's picker, only returns enabled levels.
export async function getActiveThinkingLevels(): Promise<
  ThinkingLevelOption[]
> {
  const response =
    await apiClient.get<ApiEnvelope<ThinkingLevelOption[]>>(
      "/thinking-levels",
    );
  return response.data.data;
}

// --- Admin: edit/hide (no more creating new ones) — admin/thinking-levels --

export async function getAllThinkingLevels(): Promise<ThinkingLevelOption[]> {
  const response = await apiClient.get<ApiEnvelope<ThinkingLevelOption[]>>(
    "/admin/thinking-levels",
  );
  return response.data.data;
}

// No longer creating new thinking levels via UI/API — a fixed set of
// levels, the admin only edits existing ones (see
// admin/thinking-levels/page.tsx).
export interface UpdateThinkingLevelInput {
  labelVi?: string;
  labelEn?: string;
  // The SAFE TOTAL token cap — thinking_config on the AI service side is
  // always AUTOMATIC, there's no more thinkingBudget for the admin to
  // adjust (removed entirely, see ThinkingLevelService on the BE side).
  maxOutputTokens?: number;
  // Target word count for the answer, independent of maxOutputTokens.
  targetWords?: number;
  isDefault?: boolean;
  isActive?: boolean;
  // Answer style — a fixed enum, replacing the old promptGuidance (free
  // text).
  styleKey?: ResponseStyle;
  // null = automatic thinking.
  geminiThinkingLevel?: GeminiThinkingLevel | null;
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
