import { apiClient, type ApiEnvelope } from "./api-client";

// Khớp giá trị chuỗi với GeminiProvider bên backend
// (backend/src/modules/gemini-provider/enums/gemini-provider.enum.ts) và AI
// service (ai/src/core/gemini_provider.py).
export type GeminiProvider = "ai_studio" | "vertex_ai";

export interface GeminiProviderSetting {
  provider: GeminiProvider;
}

export async function getGeminiProviderSetting(): Promise<GeminiProviderSetting> {
  const response = await apiClient.get<ApiEnvelope<GeminiProviderSetting>>(
    "/admin/gemini-provider",
  );
  return response.data.data;
}

export async function updateGeminiProviderSetting(
  provider: GeminiProvider,
): Promise<GeminiProviderSetting> {
  const response = await apiClient.patch<ApiEnvelope<GeminiProviderSetting>>(
    "/admin/gemini-provider",
    { provider },
  );
  return response.data.data;
}
