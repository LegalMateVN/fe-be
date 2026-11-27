import { apiClient, type ApiEnvelope } from "./api-client";
import type {
  ChatMessage,
  ChatRoom,
  ChatThreadPage,
  MessagePage,
} from "@/types/conversation";

// The inbox a page at a time, newest spoken first. No cursor -> the first
// page; pass the previous page's nextCursor for the next one. `q` filters
// by the other side's name on the server, threads not loaded yet included.
export async function getConversationPage(
  params: { cursor?: string; limit?: number; q?: string } = {},
): Promise<ChatThreadPage> {
  const response = await apiClient.get<ApiEnvelope<ChatThreadPage>>(
    "/conversations/threads",
    { params },
  );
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
  replyToId: string | null = null,
): Promise<ChatMessage> {
  const form = new FormData();
  form.append("caption", caption);
  form.append("clientMessageId", clientMessageId);
  if (replyToId) form.append("replyToId", replyToId);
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
  replyToId: string | null = null,
): Promise<ChatMessage> {
  const response = await apiClient.post<ApiEnvelope<ChatMessage>>(
    `/conversations/${slug}/messages`,
    replyToId
      ? { content, clientMessageId, replyToId }
      : { content, clientMessageId },
  );
  return response.data.data;
}

// A recorded voice clip, how long it plays and how loud it was along the
// way, uploaded and sent in one
// request like a file.
export async function sendVoiceMessage(
  slug: string,
  clip: Blob,
  durationMs: number,
  clientMessageId: string,
  replyToId: string | null = null,
  waveform: number[] = [],
): Promise<ChatMessage> {
  const form = new FormData();
  form.append("durationMs", String(Math.max(1, Math.round(durationMs))));
  // Multipart has no arrays: the levels go comma-separated.
  if (waveform.length > 0) form.append("waveform", waveform.join(","));
  form.append("clientMessageId", clientMessageId);
  if (replyToId) form.append("replyToId", replyToId);
  const extension = clip.type.includes("mp4")
    ? "m4a"
    : clip.type.includes("ogg")
      ? "ogg"
      : "webm";
  form.append("file", clip, `voice.${extension}`);
  const response = await apiClient.post<ApiEnvelope<ChatMessage>>(
    `/conversations/${slug}/messages/voice`,
    form,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return response.data.data;
}

// One reaction per person and message: setting another replaces it, null
// takes it off.
export async function setReaction(
  slug: string,
  messageId: string,
  emoji: string | null,
): Promise<ChatMessage> {
  const url = `/conversations/${slug}/messages/${messageId}/reaction`;
  const response =
    emoji === null
      ? await apiClient.delete<ApiEnvelope<ChatMessage>>(url)
      : await apiClient.put<ApiEnvelope<ChatMessage>>(url, { emoji });
  return response.data.data;
}

// Unsends my own message (within 24 hours). It stays on record for an
// admin reading a dispute.
export async function recallMessage(
  slug: string,
  messageId: string,
): Promise<ChatMessage> {
  const response = await apiClient.post<ApiEnvelope<ChatMessage>>(
    `/conversations/${slug}/messages/${messageId}/recall`,
  );
  return response.data.data;
}

// What changed in the thread after `since` (read, reacted to, unsent),
// for a room that has scrolled up past the newest page.
export async function getMessageChanges(
  slug: string,
  since: string,
): Promise<ChatMessage[]> {
  const response = await apiClient.get<ApiEnvelope<{ messages: ChatMessage[] }>>(
    `/conversations/${slug}/messages/changes`,
    { params: { since, limit: 100 } },
  );
  return response.data.data.messages;
}
