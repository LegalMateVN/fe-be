import { apiClient, type ApiEnvelope } from "./api-client";

// Khớp giá trị chuỗi với GeminiProvider bên backend
// (backend/src/modules/gemini-provider/enums/gemini-provider.enum.ts) và AI
// service (ai/src/core/gemini_provider.py).
export type GeminiProvider = "ai_studio" | "vertex_ai";

export interface GeminiProviderSetting {
  provider: GeminiProvider;
  // Model Gemini dùng để trả lời, RIÊNG theo từng provider (vd
  // "gemini-2.5-flash", "gemini-3.8-flash") — chỉ model của `provider` đang
  // chọn ở trên mới thực sự được dùng, model còn lại chỉ lưu sẵn để lần sau
  // chuyển provider khỏi phải gõ lại.
  aiStudioModel: string;
  vertexAiModel: string;
}

export interface UpdateGeminiProviderSettingInput {
  provider?: GeminiProvider;
  aiStudioModel?: string;
  vertexAiModel?: string;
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
