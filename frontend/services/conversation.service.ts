import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  ChatMessage,
  ChatRoom,
  ChatThread,
  MessagePage,
} from "@/types/conversation";

export async function getMyConversations(): Promise<ChatThread[]> {
  const response =
    await apiClient.get<ApiEnvelope<ChatThread[]>>("/conversations");
  return response.data.data;
}

export async function getUnreadMessageCount(): Promise<number> {
  const response = await apiClient.get<ApiEnvelope<{ count: number }>>(
    "/conversations/unread-count",
  );
  return response.data.data.count;
}

export async function getChatRoom(slug: string): Promise<ChatRoom> {
  const response = await apiClient.get<ApiEnvelope<ChatRoom>>(
    `/conversations/${slug}`,
  );
  return response.data.data;
}

// Newest first; `before` continues upwards from the oldest one shown.
export async function getMessages(
  slug: string,
  params: { before?: string; limit?: number } = {},
): Promise<MessagePage> {
  const response = await apiClient.get<ApiEnvelope<MessagePage>>(
    `/conversations/${slug}/messages`,
    { params },
  );
  return response.data.data;
}

// Marks the other side's messages read and records that we turned up —
// the event the no-show check relies on (phase2-data-model.md §7).
export async function openChatRoom(slug: string): Promise<void> {
  await apiClient.post(`/conversations/${slug}/open`);
}

// The upload and the message are one request, so there is never a file
// attached to nothing (phase2-data-model.md §3.2).
export async function sendFileMessage(
  slug: string,
  files: File[],
  caption: string,
  clientMessageId: string,
): Promise<ChatMessage> {
  const form = new FormData();
  form.append("caption", caption);
  form.append("clientMessageId", clientMessageId);
  for (const file of files) form.append("files", file);
  const response = await apiClient.post<ApiEnvelope<ChatMessage>>(
    `/conversations/${slug}/messages/file`,
    form,
    // The client defaults to JSON; without this axios sends the form
    // without a boundary and the fields never reach the route.
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return response.data.data;
}

export async function sendMessage(
  slug: string,
  content: string,
  clientMessageId: string,
): Promise<ChatMessage> {
  const response = await apiClient.post<ApiEnvelope<ChatMessage>>(
    `/conversations/${slug}/messages`,
    { content, clientMessageId },
  );
  return response.data.data;
}
