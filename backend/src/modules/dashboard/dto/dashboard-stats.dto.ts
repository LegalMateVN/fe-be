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

// Only the 3 "settled" states (completed/failed/cancelled) —
// pending/processing only last a few seconds to a few minutes, so they
// almost never make it into this historical chart in time; see
// countDocumentsInProgress() for the real-time "waiting/processing"
// figures instead.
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
  // null when no assistant message in that month recorded a
  // responseTimeMs (e.g. the whole month predates this field being
  // added).
  avgMs: number | null;
}

export class TopActiveUserDto {
  userId: number;
  name: string;
  email: string;
  questionCount: number;
}

// Only counts assistant messages with a thinkingLevelId attached — old
// messages created before the thinking level feature existed
// (thinkingLevelId=null) don't belong to any level, so they're excluded
// from this stat (see aggregateThinkingLevelUsage). labelVi/labelEn are
// taken directly from the ThinkingLevels table (Postgres), NOT a snapshot
// on the message, since this stat is about the CURRENT levels — if an
// admin renames a level, this stat must follow the newest name, unlike
// the label shown on each individual old message.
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

// A drill-down for when an admin clicks a month on the monthly charts
// above (questions / tokens / response time) — the same 3 metrics but
// broken down by day within the exact chosen month.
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
  // null if no assistant message that day recorded a responseTimeMs.
  avgMs: number | null;
}

export class DailyStatsDto {
  month: string;
  dailyQuestions: DailyQuestionCountDto[];
  dailyTokenUsage: DailyTokenUsageDto[];
  dailyResponseTime: DailyResponseTimeDto[];
}
