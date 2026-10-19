import { apiClient, type ApiEnvelope } from "./api-client";
import type { AppNotification } from "@/types/notification";

export async function getNotifications(limit: number): Promise<AppNotification[]> {
  const response = await apiClient.get<ApiEnvelope<AppNotification[]>>(
    "/notifications",
    { params: { page: 1, limit } },
  );
  return response.data.data;
}

export async function getUnreadCount(): Promise<number> {
  const response = await apiClient.get<ApiEnvelope<{ count: number }>>(
    "/notifications/unread-count",
  );
  return response.data.data.count;
}

export async function markRead(id: number): Promise<void> {
  await apiClient.patch(`/notifications/${id}/read`);
}

export async function markAllRead(): Promise<void> {
  await apiClient.patch("/notifications/read-all");
}
