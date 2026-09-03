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
}

export class MonthlyQuestionCountDto {
  month: string;
  count: number;
}

export class DocumentStatusCountDto {
  status: DocumentIngestionStatus;
  count: number;
}

export class DashboardStatsDto {
  totals: DashboardTotalsDto;
  monthlyQuestions: MonthlyQuestionCountDto[];
  documentStatusBreakdown: DocumentStatusCountDto[];
}
