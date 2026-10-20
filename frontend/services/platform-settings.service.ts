import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  PlatformSettings,
  UpdatePlatformSettingsPayload,
} from "@/types/platform-settings";

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const response = await apiClient.get<ApiEnvelope<PlatformSettings>>(
    "/admin/platform-settings",
  );
  return response.data.data;
}

export async function updatePlatformSettings(
  payload: UpdatePlatformSettingsPayload,
): Promise<PlatformSettings> {
  const response = await apiClient.patch<ApiEnvelope<PlatformSettings>>(
    "/admin/platform-settings",
    payload,
  );
  return response.data.data;
}
