import type { DocumentIngestionStatus } from "./document";

export interface DashboardTotals {
  users: number;
  usersGrowthPercent: number | null;
  documents: number;
  documentsGrowthPercent: number | null;
  chatSessions: number;
  chatSessionsGrowthPercent: number | null;
  questionsThisMonth: number;
  questionsGrowthPercent: number | null;
}

export interface MonthlyQuestionCount {
  month: string;
  count: number;
}

export interface DocumentStatusCount {
  status: DocumentIngestionStatus;
  count: number;
}

export interface DashboardStats {
  totals: DashboardTotals;
  monthlyQuestions: MonthlyQuestionCount[];
  documentStatusBreakdown: DocumentStatusCount[];
}
