import { apiClient, type ApiEnvelope } from "./api-client";
import { useAuthStore } from "@/store/auth-store";
import type {
  AttachmentPayload,
  ChatMessageDto,
  ChatSessionDto,
  Citation,
  GetMessagesPage,
  GetSessionsPage,
  UploadedAttachment,
} from "@/types/chat";

// Upload + đọc/OCR sẵn 1 file/ảnh lên Minio NGAY LÚC người dùng đính kèm
// (không đợi Send, không cần session đã tồn tại — xem
// ChatAttachmentController bên BE). Trả về metadata (objectKey +
// extractedText đã resolve sẵn) dùng làm tham chiếu trong
// sendMessage/sendMessageStream, không phải file thật.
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

// Lấy presigned URL tạm (5 phút) để hiện lại ảnh/file đính kèm ĐÃ GỬI sau
// khi reload — lúc gửi FE tự hiện bằng blob URL cục bộ (không cần gọi hàm
// này), nhưng blob đó không sống sót qua reload trang, chỉ còn objectKey
// trong lịch sử message load từ BE (xem SentImageAttachment trong
// chat-interface.tsx).
export async function getAttachmentViewUrl(objectKey: string): Promise<string> {
  const response = await apiClient.get<ApiEnvelope<{ url: string }>>(
    `/chats/attachments/view-url`,
    { params: { objectKey } },
  );
  return response.data.data.url;
}

// Lazy loading: không có cursor -> session ghim (đủ) + trang mới nhất của
// session không ghim. Truyền cursor (nextCursor của lần gọi trước) để lấy
// tiếp trang session không ghim cũ hơn.
export async function getSessions(cursor?: string): Promise<GetSessionsPage> {
  const response = await apiClient.get<ApiEnvelope<GetSessionsPage>>(
    "/chats/sessions",
    { params: cursor ? { cursor } : undefined },
  );
  return response.data.data;
}

// Tra cứu session bằng slug trên URL (/sessions/:slug) khi chưa có sẵn trong
// danh sách sidebar đã tải (mở thẳng link/bookmark/reload) — trả về id thật
// để dùng cho mọi API còn lại như trước giờ.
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

// Lazy loading: không có cursor -> trang mới nhất. Truyền cursor (nextCursor
// của lần gọi trước) để lấy tiếp trang cũ hơn.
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

// URL công khai ngắn hạn (5 phút) trỏ vào file .docx sinh từ câu trả lời AI —
// dùng để vừa tải về máy (window.open thẳng URL, BE ép Content-Disposition
// "attachment") vừa xem qua Google Docs Viewer (lồng URL này vào
// docs.google.com/viewer?url=...), xem ChatMessageExportService bên BE.
export async function getMessageExportUrl(
  sessionId: number,
  messageId: string | number,
): Promise<string> {
  const response = await apiClient.get<ApiEnvelope<{ url: string }>>(
    `/chats/sessions/${sessionId}/messages/${messageId}/export-url`,
  );
  return response.data.data.url;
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
  // Cập nhật tiến trình xử lý TRƯỚC khi có chunk trả lời đầu tiên (hiện tại
  // chỉ có lúc đang đọc file/ảnh đính kèm — có thể chậm nếu cần OCR) — không
  // phải nội dung câu trả lời, chỉ để FE hiện tạm thay vì màn hình trống.
  onStatus?: (text: string) => void;
  onCitations?: (citations: Citation[]) => void;
  onChunk?: (text: string) => void;
  // objectKey THẬT (đã commit, xem chat-messages.service.ts) của các file vừa
  // gửi kèm tin nhắn này — khác objectKey staging FE đã dùng để append tin
  // nhắn optimistic lúc bấm Send (xem chat-store.ts::sendMessage), phải patch
  // lại để các lượt xem/tải file sau đó trong phiên hiện tại không gọi nhầm
  // objectKey cũ đã bị move.
  onAttachments?: (attachments: AttachmentPayload[]) => void;
  onMessageSaved?: (
    messageId: string,
    status: string,
    language: string | null,
  ) => void;
  onTitleChunk?: (text: string) => void;
  onTitleDone?: (title: string) => void;
  onError?: (message: string) => void;
}

// Gửi tin nhắn và nhận câu trả lời AI dạng SSE (server-sent events), stream
// từng token thay vì đợi xong toàn bộ. Dùng fetch + ReadableStream thay vì
// EventSource gốc vì EventSource không gửi được header Authorization.
export async function sendMessageStream(
  sessionId: number,
  content: string,
  thinkingLevelId: number | null,
  handlers: SendMessageStreamHandlers,
  signal?: AbortSignal,
  attachments?: AttachmentPayload[],
): Promise<void> {
  const token = useAuthStore.getState().token;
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
      handlers.onMessageSaved?.(
        event.messageId ?? "",
        event.status ?? "",
        event.language ?? null,
      );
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
