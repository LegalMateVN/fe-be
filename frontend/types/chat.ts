// Hình dạng trả về từ GET /thinking-levels (chỉ mức đang bật) và
// GET /admin/thinking-levels (admin, gồm cả mức đã ẩn) — khớp entity
// ThinkingLevel bên BE. Số lượng/nội dung mức do admin CRUD, không còn cố
// định 3 giá trị low/medium/high.
export interface ThinkingLevelOption {
  id: number;
  key: string;
  labelVi: string;
  labelEn: string;
  thinkingBudget: number;
  maxOutputTokens: number;
  sortOrder: number;
  isDefault: boolean;
  isActive: boolean;
  // Chỉ GET /thinking-levels (composer) trả field này — mức có nhiều lượt
  // dùng nhất theo message thật (xem ThinkingLevelService.getMostUsedThinkingLevelId
  // bên BE). GET /admin/thinking-levels không trả, nên optional.
  isMostUsed?: boolean;
  // Hướng dẫn phong cách trả lời admin tự viết tay — optional, LUÔN được AI
  // service ghép THÊM vào hướng dẫn độ dài tự động, không thay thế. null =
  // chỉ dùng hướng dẫn độ dài tự động.
  promptGuidance?: string | null;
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
}

export interface ChatHistoryItem {
  id: number;
  title: string;
  isPinned?: boolean;
}

// Hình dạng session thô trả về từ BE (chat-session module, Postgres).
export interface ChatSessionDto {
  id: number;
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
