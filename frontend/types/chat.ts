// Khớp enum ResponseStyle bên BE (backend/src/modules/thinking-level/enums/
// response-style.enum.ts) — ENUM CỐ ĐỊNH thay cho promptGuidance (text tự do
// trước đây), mỗi giá trị map cứng sang 1 đoạn prompt do dev viết (xem
// ai/src/services/generation_service.py::STYLE_PROMPT_FRAGMENTS).
export type ResponseStyle = "neutral" | "formal" | "friendly";

// Hình dạng trả về từ GET /thinking-levels (chỉ mức đang bật) và
// GET /admin/thinking-levels (admin, gồm cả mức đã ẩn) — khớp entity
// ThinkingLevel bên BE. Số lượng/nội dung mức do admin CRUD, không còn cố
// định 3 giá trị low/medium/high.
export interface ThinkingLevelOption {
  id: number;
  key: string;
  labelVi: string;
  labelEn: string;
  // Trần TỔNG token AN TOÀN cho 1 lượt — thinking_config bên AI service luôn
  // AUTOMATIC (không ép trần riêng cho thinking nữa, đã benchmark thật).
  maxOutputTokens: number;
  // Số từ mục tiêu cho câu trả lời, độc lập với maxOutputTokens — xem
  // GenerationService._build_length_guidance bên AI service.
  targetWords: number;
  sortOrder: number;
  isDefault: boolean;
  isActive: boolean;
  // Chỉ GET /thinking-levels (composer) trả field này — mức có nhiều lượt
  // dùng nhất theo message thật (xem ThinkingLevelService.getMostUsedThinkingLevelId
  // bên BE). GET /admin/thinking-levels không trả, nên optional.
  isMostUsed?: boolean;
  // Phong cách trả lời — ENUM cố định, LUÔN được AI service ghép THÊM vào
  // hướng dẫn độ dài tự động, không thay thế.
  styleKey: ResponseStyle;
}

// Khớp field name (snake_case) với schema Citation bên AI service
// (ai/src/schemas/ask.py) — BE chỉ forward nguyên văn, không transform.
export interface Citation {
  // Số thứ tự khối "TÀI LIỆU n" gốc — dùng để khớp marker "[[n]]" AI chèn
  // inline trong answer với đúng citation này (xem chat-interface.tsx).
  index: number;
  text: string;
  content: string;
  document_title: string | null;
  article: string | null; // Điều
  clause: string | null; // Khoản
  point: string | null; // Điểm
  source_file: string | null;
  document_id: number | null;
  score: number;
}

// Metadata 1 file/ảnh đã upload lên Minio qua POST .../attachments — KHÔNG
// chứa nội dung file, chỉ tham chiếu (objectKey) + đủ thông tin để render
// preview/chip (xem composer trong chat-interface.tsx).
export interface Attachment {
  objectKey: string;
  fileName: string;
  mimeType: string;
  size: number;
  // CHỈ set client-side ngay lúc gửi (blob URL từ File gốc, xem onSubmit
  // trong chat-interface.tsx) để bong bóng user message hiện thumbnail ảnh
  // thật thay vì chip tên file — KHÔNG gửi lên BE (chat-store.ts tự lọc field
  // này ra trước khi gọi API) và KHÔNG có khi load lại lịch sử từ BE (blob
  // URL không sống sót qua reload).
  previewUrl?: string;
}

// Kết quả upload+resolve (POST /chats/attachments) — chạy NGAY LÚC đính kèm
// (không đợi Send), xem ChatAttachmentService bên BE. extractedText được
// composer giữ lại và gửi kèm nguyên văn lúc Send, để AI service khỏi phải
// tải+parse/OCR lại. `error` KHÔNG chặn gửi — chỉ để hiện cảnh báo nhẹ trên
// chip (fail-soft, cùng triết lý AI service).
export interface UploadedAttachment extends Attachment {
  extractedText: string | null;
  isImage: boolean;
  error: string | null;
}

// Đúng field backend AttachmentDto chấp nhận (xem
// create-message.dto.ts::AttachmentDto) — KHÔNG gửi nguyên UploadedAttachment
// lúc Send: `isImage`/`error` chỉ dùng để hiện chip trong composer, backend
// ValidationPipe bật forbidNonWhitelisted nên field lạ sẽ bị 400. `null` bị
// bỏ qua thay vì gửi lên (extractedText optional).
export interface AttachmentPayload extends Attachment {
  extractedText?: string;
}

// State của 1 file đính kèm ĐANG SOẠN trong composer (chưa gửi) — sống ở
// chat-store.ts::draftAttachments (không phải useState cục bộ trong
// ChatInterface) để không mất khi chuyển session (xem ghi chú ở
// chat-store.ts::drafts). `file` giữ nguyên object File JS thật (Zustand
// không cần serialize, chỉ sống trong bộ nhớ) để preview ảnh phục hồi được
// qua URL.createObjectURL sau khi remount.
export interface ComposerAttachment {
  localId: string;
  file: File;
  status: "uploading" | "ready" | "error";
  // Có giá trị khi status === "ready" — kết quả upload+resolve thật.
  result?: UploadedAttachment;
  // Có giá trị khi status === "error" — lỗi UPLOAD (validate mime/size,
  // mất mạng...), KHÁC lỗi đọc nội dung (result.error, vẫn coi là "ready").
  errorMessage?: string;
  abortController?: AbortController;
}

export interface Message {
  id: number | string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  // Trạng thái lượt trả lời (vd "error") — chỉ có trong phiên đang mở, lấy
  // từ event "message_saved" của SSE, không được lưu lại khi tải lại lịch sử.
  status?: string;
  citations?: Citation[];
  // Ngôn ngữ AI phát hiện cho CÂU TRẢ LỜI này (vd "Vietnamese", "English") —
  // dùng để hiện đúng chữ "Nguồn"/"Source" theo ngôn ngữ trả lời, có thể khác
  // với ngôn ngữ giao diện đang chọn (xem chat-interface.tsx).
  language?: string | null;
  // Chỉ có ở message role="user" đã đính kèm file/ảnh khi gửi.
  attachments?: Attachment[] | null;
  // true khi content đang là text trạng thái tạm (vd "Đang đọc tệp đính
  // kèm...") từ event "status", KHÔNG phải câu trả lời thật — dùng để hiện
  // spinner giống lúc AI đang suy nghĩ. Chunk nội dung thật đầu tiên tắt cờ
  // này (xem onStatus/onChunk trong chat-store.ts).
  isStatusPlaceholder?: boolean;
}

export interface ChatHistoryItem {
  id: number;
  // Dùng để route "/sessions/:slug" thay vì lộ `id` trên URL — undefined chỉ
  // ở phiên nháp chưa lưu BE (id âm, xem createNewSession bên chat-store.ts).
  slug?: string;
  title: string;
  isPinned?: boolean;
}

// Hình dạng session thô trả về từ BE (chat-session module, Postgres).
export interface ChatSessionDto {
  id: number;
  slug: string;
  title: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

// Hình dạng message thô trả về từ BE (chat-messages module, MongoDB —
// dùng _id thay vì id).
export interface ChatMessageDto {
  id?: number | string;
  _id?: string;
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
  citations?: Citation[] | null;
  language?: string | null;
  attachments?: Attachment[] | null;
}

// GET .../messages trả về theo trang, mới nhất trước — xem
// GetSessionMessagesResult bên BE (chat-messages.service.ts).
export interface GetMessagesPage {
  messages: ChatMessageDto[];
  nextCursor: string | null;
}

// GET /chats/sessions trả về theo trang — xem GetUserSessionsResult bên BE
// (chat-session.service.ts). `pinned` luôn đủ (không phân trang), chỉ
// `recent` (không ghim) mới lazy-load theo `nextCursor`.
export interface GetSessionsPage {
  pinned: ChatSessionDto[];
  recent: ChatSessionDto[];
  nextCursor: string | null;
}
