import { apiClient, type ApiEnvelope } from "./api-client";
import { getAccessToken } from "@/lib/auth-session";
import type {
  AttachmentPayload,
  ChatBookingDraft,
  ChatLink,
  ChatMessageDto,
  ChatSessionDto,
  Citation,
  FeedbackRating,
  FeedbackReasonCode,
  MessageFeedback,
  GetMessagesPage,
  GetSessionsPage,
  UploadedAttachment,
} from "@/types/chat";

// Uploads + downloads/OCRs a file/image to Minio RIGHT WHEN the user
// attaches it (not waiting for Send, no session needs to exist yet —
// see ChatAttachmentController on the BE). Returns metadata (objectKey +
// already-resolved extractedText) used as a reference in
// sendMessage/sendMessageStream, not the real file.
export async function uploadAttachment(
  file: File,
  signal?: AbortSignal,
): Promise<UploadedAttachment> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiClient.post<ApiEnvelope<UploadedAttachment>>(
    `/chats/attachments`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" }, signal },
  );
  return response.data.data;
}

// Fetches a temporary presigned URL (5 minutes) to redisplay an
// already-sent attachment/image after a reload — at send time the FE
// shows it itself via a local blob URL (no need to call this), but that
// blob doesn't survive a page reload, leaving only the objectKey in
// message history loaded from the BE (see SentImageAttachment in
// chat-interface.tsx).
export async function getAttachmentViewUrl(objectKey: string): Promise<string> {
  const response = await apiClient.get<ApiEnvelope<{ url: string }>>(
    `/chats/attachments/view-url`,
    { params: { objectKey } },
  );
  return response.data.data.url;
}

// Lazy loading: no cursor -> pinned sessions (all of them) + the most
// recent page of unpinned sessions. Pass a cursor (the previous call's
// nextCursor) to fetch the next, older page of unpinned sessions.
export async function getSessions(cursor?: string): Promise<GetSessionsPage> {
  const response = await apiClient.get<ApiEnvelope<GetSessionsPage>>(
    "/chats/sessions",
    { params: cursor ? { cursor } : undefined },
  );
  return response.data.data;
}

// Looks up a session by the slug in the URL (/sessions/:slug) when it
// isn't already in the loaded sidebar list (opening a link/bookmark/
// reload directly) — returns the real id to use for every other API as
// before.
export async function getSessionBySlug(slug: string): Promise<ChatSessionDto> {
  const response = await apiClient.get<ApiEnvelope<ChatSessionDto>>(
    `/chats/sessions/by-slug/${slug}`,
  );
  return response.data.data;
}

export async function createSession(title?: string): Promise<ChatSessionDto> {
  const response = await apiClient.post<ApiEnvelope<ChatSessionDto>>(
    "/chats/sessions",
    { title },
  );
  return response.data.data;
}

// Lazy loading: no cursor -> the most recent page. Pass a cursor (the
// previous call's nextCursor) to fetch the next, older page.
export async function getMessages(
  sessionId: number,
  cursor?: string,
): Promise<GetMessagesPage> {
  const response = await apiClient.get<ApiEnvelope<GetMessagesPage>>(
    `/chats/sessions/${sessionId}/messages`,
    { params: cursor ? { cursor } : undefined },
  );
  return response.data.data;
}

// A short-lived (60-minute) public URL pointing to a .docx file generated
// from an AI answer — used both to download it directly
// (window.open on the URL, the BE forces Content-Disposition
// "attachment") and to view it through Microsoft's Office Online viewer
// (see lib/office-viewer-url.ts), see ChatMessageExportService on the BE.
export async function getMessageExportUrl(
  sessionId: number,
  messageId: string | number,
): Promise<string> {
  const response = await apiClient.get<ApiEnvelope<{ url: string }>>(
    `/chats/sessions/${sessionId}/messages/${messageId}/export-url`,
  );
  return response.data.data.url;
}

// The tables of an AI answer as an .xlsx (one sheet each), for the
// "Xuất Excel" button: the bytes and the name the backend gave the file.
export async function downloadMessageExcel(
  sessionId: number,
  messageId: string,
): Promise<{ blob: Blob; fileName: string }> {
  const response = await apiClient.get<Blob>(
    `/chats/sessions/${sessionId}/messages/${messageId}/export/xlsx`,
    { responseType: "blob" },
  );
  const disposition = String(response.headers["content-disposition"] ?? "");
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
  return {
    blob: response.data,
    fileName: encoded ? decodeURIComponent(encoded) : "bang.xlsx",
  };
}

// 👍/👎 on an AI answer (only the chat's owner, only assistant messages).
// rating=null clears it. Returns the rating now stored (null if cleared).
export async function setMessageFeedback(
  messageId: string | number,
  rating: FeedbackRating | null,
  reasonCode?: FeedbackReasonCode | null,
  reason?: string | null,
): Promise<MessageFeedback | null> {
  const response = await apiClient.post<ApiEnvelope<MessageFeedback | null>>(
    `/chats/messages/${messageId}/feedback`,
    {
      rating,
      ...(reasonCode !== undefined ? { reasonCode } : {}),
      ...(reason !== undefined ? { reason } : {}),
    },
  );
  return response.data.data;
}

export async function sendMessage(
  sessionId: number,
  content: string,
  thinkingLevelId: number | null,
  attachments?: AttachmentPayload[],
): Promise<ChatMessageDto> {
  const response = await apiClient.post<ApiEnvelope<ChatMessageDto>>(
    `/chats/sessions/${sessionId}/messages`,
    {
      role: "user",
      content,
      thinkingLevelId: thinkingLevelId ?? undefined,
      attachments: attachments?.length ? attachments : undefined,
    },
  );
  return response.data.data;
}

export interface SendMessageStreamHandlers {
  // A processing-progress update BEFORE the first answer chunk arrives
  // (currently only fires while reading an attached file/image — can be
  // slow if OCR is needed) — not answer content, only for the FE to show
  // something temporary instead of a blank screen.
  onStatus?: (text: string) => void;
  onCitations?: (citations: Citation[]) => void;
  onChunk?: (text: string) => void;
  // The REAL objectKey (already committed, see chat-messages.service.ts)
  // of the files just sent with this message — different from the
  // staging objectKey the FE used to append the optimistic message at
  // Send time (see chat-store.ts::sendMessage), must be patched back so
  // later view/download attempts within the current session don't
  // wrongly call the old, now-moved objectKey.
  onAttachments?: (attachments: AttachmentPayload[]) => void;
  onMessageSaved?: (saved: SavedAnswer) => void;
  onTitleChunk?: (text: string) => void;
  onTitleDone?: (title: string) => void;
  onError?: (message: string) => void;
}

// What the SSE "message_saved" event says about the answer just saved
// (see ChatMessagesService.streamAiReply on the BE).
export interface SavedAnswer {
  messageId: string;
  status: string;
  language: string | null;
  practiceArea: string | null;
  lawyers: string[] | null;
  bookingDraft: ChatBookingDraft | null;
  links: ChatLink[] | null;
}

// Sends a message and receives the AI's answer as SSE (server-sent
// events), streaming token by token instead of waiting for the whole
// thing. Uses fetch + ReadableStream instead of the native EventSource
// since EventSource can't send an Authorization header.
export async function sendMessageStream(
  sessionId: number,
  content: string,
  thinkingLevelId: number | null,
  handlers: SendMessageStreamHandlers,
  signal?: AbortSignal,
  attachments?: AttachmentPayload[],
): Promise<void> {
  // A plain fetch skips apiClient's interceptors, so refresh here.
  const token = await getAccessToken();
  const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

  const response = await fetch(
    `${baseUrl}/chats/sessions/${sessionId}/messages/stream`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        role: "user",
        content,
        thinkingLevelId: thinkingLevelId ?? undefined,
        attachments: attachments?.length ? attachments : undefined,
      }),
      signal,
    },
  );

  if (!response.ok || !response.body) {
    throw new Error(`Gửi tin nhắn thất bại (HTTP ${response.status})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    let separatorIndex = buffer.indexOf("\n\n");
    while (separatorIndex !== -1) {
      const rawEvent = buffer.slice(0, separatorIndex);
      buffer = buffer.slice(separatorIndex + 2);

      const dataLine = rawEvent
        .split("\n")
        .find((line) => line.startsWith("data:"));

      if (dataLine) {
        const jsonText = dataLine.slice("data:".length).trim();
        if (jsonText) {
          dispatchStreamEvent(JSON.parse(jsonText), handlers);
        }
      }

      separatorIndex = buffer.indexOf("\n\n");
    }
  }
}

interface StreamEvent {
  type: string;
  citations?: Citation[];
  text?: string;
  messageId?: string;
  status?: string;
  title?: string;
  message?: string;
  language?: string | null;
  practiceArea?: string | null;
  lawyers?: string[] | null;
  bookingDraft?: ChatBookingDraft | null;
  links?: ChatLink[] | null;
  attachments?: AttachmentPayload[];
}

function dispatchStreamEvent(
  event: StreamEvent,
  handlers: SendMessageStreamHandlers,
): void {
  switch (event.type) {
    case "status":
      handlers.onStatus?.(event.text ?? "");
      break;
    case "citations":
      handlers.onCitations?.(event.citations ?? []);
      break;
    case "attachments":
      handlers.onAttachments?.(event.attachments ?? []);
      break;
    case "chunk":
      handlers.onChunk?.(event.text ?? "");
      break;
    case "message_saved":
      handlers.onMessageSaved?.({
        messageId: event.messageId ?? "",
        status: event.status ?? "",
        language: event.language ?? null,
        practiceArea: event.practiceArea ?? null,
        lawyers: event.lawyers ?? null,
        bookingDraft: event.bookingDraft ?? null,
        links: event.links ?? null,
      });
      break;
    case "title_chunk":
      handlers.onTitleChunk?.(event.text ?? "");
      break;
    case "title_done":
      handlers.onTitleDone?.(event.title ?? "");
      break;
    case "error":
      handlers.onError?.(event.message ?? "");
      break;
  }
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

export async function reorderSession(
  sessionId: number,
  prevSessionId: number | null,
  nextSessionId: number | null,
): Promise<ChatSessionDto> {
  const response = await apiClient.patch<ApiEnvelope<ChatSessionDto>>(
    `/chats/sessions/${sessionId}/reorder`,
    { prevSessionId, nextSessionId },
  );
  return response.data.data;
}
