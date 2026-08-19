import { apiClient, type ApiEnvelope } from "./api-client";
import type { ChatMessageDto, ChatSessionDto } from "@/types/chat";

export async function getSessions(): Promise<ChatSessionDto[]> {
  const response =
    await apiClient.get<ApiEnvelope<ChatSessionDto[]>>("/chats/sessions");
  return response.data.data;
}

export async function createSession(title?: string): Promise<ChatSessionDto> {
  const response = await apiClient.post<ApiEnvelope<ChatSessionDto>>(
    "/chats/sessions",
    { title },
  );
  return response.data.data;
}

export async function getMessages(
  sessionId: number,
): Promise<ChatMessageDto[]> {
  const response = await apiClient.get<ApiEnvelope<ChatMessageDto[]>>(
    `/chats/sessions/${sessionId}/messages`,
  );
  return response.data.data;
}

export async function sendMessage(
  sessionId: number,
  content: string,
): Promise<ChatMessageDto> {
  const response = await apiClient.post<ApiEnvelope<ChatMessageDto>>(
    `/chats/sessions/${sessionId}/messages`,
    { role: "user", content },
  );
  return response.data.data;
}

export async function updateSessionPin(
  sessionId: number,
  isPinned: boolean,
): Promise<ChatSessionDto> {
  const response = await apiClient.patch<ApiEnvelope<ChatSessionDto>>(
    `/chats/sessions/${sessionId}`,
    { isPinned },
  );
  return response.data.data;
}

export async function updateSessionTitle(
  sessionId: number,
  title: string,
): Promise<ChatSessionDto> {
  const response = await apiClient.patch<ApiEnvelope<ChatSessionDto>>(
    `/chats/sessions/${sessionId}`,
    { title },
  );
  return response.data.data;
}

export async function deleteSession(sessionId: number): Promise<void> {
  await apiClient.delete(`/chats/sessions/${sessionId}`);
}
