import { apiClient, type ApiEnvelope } from "./api-client";

// List of Gemini models selectable in the AI Management page dropdown —
// backed by the GeminiModels table (admin/gemini-models), API-only: add/
// edit/remove is done by devs calling the API directly (Postman/Swagger),
// this page only needs to read the list to populate the dropdown.
export interface GeminiModel {
  id: number;
  name: string;
  sortOrder: number;
  // false = soft-disabled (GeminiModelService.softDelete) — hidden from
  // NEW selections but still returned here so the admin page can keep
  // showing it if it's the model a GeminiProviderSetting is currently
  // pointing at (see gemini-provider-setting.entity.ts's FK).
  isActive: boolean;
}

export async function getGeminiModels(): Promise<GeminiModel[]> {
  const response = await apiClient.get<ApiEnvelope<GeminiModel[]>>(
    "/admin/gemini-models",
  );
  return response.data.data;
}
