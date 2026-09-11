import { DocumentIngestionStatus } from '../../document/enums/documentIngestionStatus.enum';

export class DashboardTotalsDto {
  users: number;
  usersGrowthPercent: number | null;
  documents: number;
  documentsGrowthPercent: number | null;
  chatSessions: number;
  chatSessionsGrowthPercent: number | null;
  questionsThisMonth: number;
  questionsGrowthPercent: number | null;
  tokensThisMonth: number;
  tokensGrowthPercent: number | null;
  avgResponseTimeMsThisMonth: number | null;
  avgResponseTimeMsGrowthPercent: number | null;
}

export class MonthlyQuestionCountDto {
  month: string;
  count: number;
}

// Chỉ 3 trạng thái "chốt" (đã hoàn tất/lỗi/hủy) — pending/processing chỉ
// thoáng qua trong vài giây tới vài phút nên gần như không bao giờ kịp lên
// biểu đồ lịch sử này, xem countDocumentsInProgress() cho số liệu "đang
// chờ/xử lý" tức thời thay thế.
export type SettledDocumentStatus =
  | DocumentIngestionStatus.COMPLETED
  | DocumentIngestionStatus.FAILED
  | DocumentIngestionStatus.CANCELLED;

export class DocumentStatusCountDto {
  status: SettledDocumentStatus;
  count: number;
}

export class DocumentsInProgressDto {
  pending: number;
  processing: number;
}

export class DocumentTypeCountDto {
  fileType: 'PDF' | 'DOCX' | 'TXT';
  count: number;
}

export class MonthlyTokenUsageDto {
  month: string;
  promptTokens: number;
  completionTokens: number;
}

export class MonthlyResponseTimeDto {
  month: string;
  // null khi tháng đó chưa có message assistant nào ghi được responseTimeMs
  // (vd toàn bộ tháng nằm trước khi field này được thêm vào).
  avgMs: number | null;
}

export class TopActiveUserDto {
  userId: number;
  name: string;
  email: string;
  questionCount: number;
}

// Chỉ tính message assistant đã gắn thinkingLevelId — message cũ tạo trước
// khi tính năng thinking level tồn tại (thinkingLevelId=null) không thuộc
// mức nào nên bị loại khỏi thống kê này (xem aggregateThinkingLevelUsage).
// labelVi/labelEn lấy nguyên từ bảng ThinkingLevels (Postgres) chứ KHÔNG
// phải snapshot trên message, vì đây là thống kê theo mức HIỆN CÓ — admin
// đổi tên mức thì thống kê phải theo tên mới nhất, khác với label hiển thị
// trên từng message cũ.
export class ThinkingLevelUsageDto {
  thinkingLevelId: number;
  labelVi: string;
  labelEn: string;
  isActive: boolean;
  count: number;
}

export class DashboardStatsDto {
  totals: DashboardTotalsDto;
  monthlyQuestions: MonthlyQuestionCountDto[];
  documentStatusBreakdown: DocumentStatusCountDto[];
  documentsInProgress: DocumentsInProgressDto;
  documentsByType: DocumentTypeCountDto[];
  monthlyTokenUsage: MonthlyTokenUsageDto[];
  monthlyResponseTime: MonthlyResponseTimeDto[];
  topActiveUsers: TopActiveUserDto[];
  thinkingLevelUsage: ThinkingLevelUsageDto[];
}

// Drill-down khi admin bấm vào 1 tháng trên các biểu đồ theo tháng ở trên
// (lượt hỏi / token / thời gian phản hồi) — cùng 3 chỉ số đó nhưng chi tiết
// theo từng ngày trong đúng tháng được chọn.
export class DailyQuestionCountDto {
  date: string;
  count: number;
}

export class DailyTokenUsageDto {
  date: string;
  promptTokens: number;
  completionTokens: number;
}

export class DailyResponseTimeDto {
  date: string;
  // null nếu ngày đó không có message assistant nào ghi được responseTimeMs.
  avgMs: number | null;
}

export class DailyStatsDto {
  month: string;
  dailyQuestions: DailyQuestionCountDto[];
  dailyTokenUsage: DailyTokenUsageDto[];
  dailyResponseTime: DailyResponseTimeDto[];
}
