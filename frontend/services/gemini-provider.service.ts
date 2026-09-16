import { apiClient, type ApiEnvelope } from "./api-client";

// Matches the string values of GeminiProvider on the backend
// (backend/src/modules/gemini-provider/enums/gemini-provider.enum.ts) and
// the AI service (ai/src/core/gemini_provider.py).
export type GeminiProvider = "ai_studio" | "vertex_ai";

export interface GeminiProviderSetting {
  provider: GeminiProvider;
  // The Gemini model used to answer, SEPARATELY per provider — only the
  // model of the `provider` currently selected above is actually used,
  // the other one is just kept saved so switching providers later doesn't
  // require re-picking it. `*ModelId` is a real FK into GeminiModels (see
  // gemini-model.service.ts) — used to bind the admin page's Select; the
  // plain-string `*Model` is the resolved name, kept for display.
  aiStudioModelId: number;
  aiStudioModel: string;
  vertexAiModelId: number;
  vertexAiModel: string;
}

export interface UpdateGeminiProviderSettingInput {
  provider?: GeminiProvider;
  aiStudioModelId?: number;
  vertexAiModelId?: number;
}

export async function getGeminiProviderSetting(): Promise<GeminiProviderSetting> {
  const response = await apiClient.get<ApiEnvelope<GeminiProviderSetting>>(
    "/admin/gemini-provider",
  );
  return response.data.data;
}

export async function updateGeminiProviderSetting(
  input: UpdateGeminiProviderSettingInput,
): Promise<GeminiProviderSetting> {
  const response = await apiClient.patch<ApiEnvelope<GeminiProviderSetting>>(
    "/admin/gemini-provider",
    input,
  );
  return response.data.data;
}
