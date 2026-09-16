export interface DashboardTotals {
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

export interface MonthlyQuestionCount {
  month: string;
  count: number;
}

// Only the 3 "settled" states — see DocumentsInProgress for
// pending/processing.
export type SettledDocumentStatus = "completed" | "failed" | "cancelled";

export interface DocumentStatusCount {
  status: SettledDocumentStatus;
  count: number;
}

export interface DocumentsInProgress {
  pending: number;
  processing: number;
}

export interface DocumentTypeCount {
  fileType: "PDF" | "DOCX" | "TXT";
  count: number;
}

export interface MonthlyTokenUsage {
  month: string;
  promptTokens: number;
  completionTokens: number;
}

export interface MonthlyResponseTime {
  month: string;
  avgMs: number | null;
}

export interface TopActiveUser {
  userId: number;
  name: string;
  email: string;
  questionCount: number;
}

export interface ThinkingLevelUsage {
  thinkingLevelId: number;
  labelVi: string;
  labelEn: string;
  isActive: boolean;
  count: number;
}

export interface DashboardStats {
  totals: DashboardTotals;
  monthlyQuestions: MonthlyQuestionCount[];
  documentStatusBreakdown: DocumentStatusCount[];
  documentsInProgress: DocumentsInProgress;
  documentsByType: DocumentTypeCount[];
  monthlyTokenUsage: MonthlyTokenUsage[];
  monthlyResponseTime: MonthlyResponseTime[];
  topActiveUsers: TopActiveUser[];
  thinkingLevelUsage: ThinkingLevelUsage[];
}

export interface DailyQuestionCount {
  date: string;
  count: number;
}

export interface DailyTokenUsage {
  date: string;
  promptTokens: number;
  completionTokens: number;
}

export interface DailyResponseTime {
  date: string;
  avgMs: number | null;
}

export interface DailyStats {
  month: string;
  dailyQuestions: DailyQuestionCount[];
  dailyTokenUsage: DailyTokenUsage[];
  dailyResponseTime: DailyResponseTime[];
}
