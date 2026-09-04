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
}

export interface Message {
  id: number | string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  // Trạng thái lượt trả lời (vd "error") — chỉ có trong phiên đang mở, lấy
  // từ event "message_saved" của SSE, không được lưu lại khi tải lại lịch sử.
  status?: string;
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
}

// GET .../messages trả về theo trang, mới nhất trước — xem
// GetSessionMessagesResult bên BE (chat-messages.service.ts).
export interface GetMessagesPage {
  messages: ChatMessageDto[];
  nextCursor: string | null;
}
