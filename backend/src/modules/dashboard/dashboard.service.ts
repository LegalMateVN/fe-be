import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectRepository } from '@nestjs/typeorm';
import { Model } from 'mongoose';
import { In, Repository } from 'typeorm';
import { isStaffRole, STAFF_ROLES } from 'src/global/globalEnum';
import { ChatMessage } from '../chat-messages/schemas/chat-message.schema';
import { ChatSession } from '../chat-session/entities/chat-session.entity';
import { Document } from '../document/entities/document.entity';
import { DocumentIngestionStatus } from '../document/enums/documentIngestionStatus.enum';
import { ThinkingLevel } from '../thinking-level/entities/thinking-level.entity';
import { User } from '../user/entities/user.entity';
import {
  DailyResponseTimeDto,
  DailyStatsDto,
  DailyTokenUsageDto,
  DashboardStatsDto,
  DocumentTypeCountDto,
  MonthlyResponseTimeDto,
  MonthlyTokenUsageDto,
  SettledDocumentStatus,
  ThinkingLevelUsageDto,
  TopActiveUserDto,
} from './dto/dashboard-stats.dto';

const MONTHLY_QUESTIONS_MONTH_COUNT = 6;
const TOP_ACTIVE_USERS_LIMIT = 5;

const SETTLED_STATUSES: SettledDocumentStatus[] = [
  DocumentIngestionStatus.COMPLETED,
  DocumentIngestionStatus.FAILED,
  DocumentIngestionStatus.CANCELLED,
];

// The mimeType stored for TXT includes a charset ("text/plain;
// charset=utf-8"), so matching is done by prefix — the same approach as
// document.service.ts (FILE_TYPE_MIME_PREFIX) filtering by file type,
// keeping the PDF/DOCX/TXT labels consistent throughout the app.
const FILE_TYPE_MIME_PREFIX: [DocumentTypeCountDto['fileType'], string][] = [
  ['PDF', 'application/pdf'],
  [
    'DOCX',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  ['TXT', 'text/plain'],
];

// null = no previous month's data to compare against ("New") — different
// from 0%, avoiding the misleading impression of "no growth" when there
// was actually never any data at all.
function growthPercent(current: number, previous: number): number | null {
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }

  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function dayKey(date: Date): string {
  return `${monthKey(date)}-${String(date.getDate()).padStart(2, '0')}`;
}

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Document)
    private readonly documentRepository: Repository<Document>,
    @InjectRepository(ChatSession)
    private readonly chatSessionRepository: Repository<ChatSession>,
    @InjectRepository(ThinkingLevel)
    private readonly thinkingLevelRepository: Repository<ThinkingLevel>,
    @InjectModel(ChatMessage.name)
    private readonly chatMessageModel: Model<ChatMessage>,
  ) {}

  async getStats(): Promise<DashboardStatsDto> {
    const now = new Date();
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const startOfWindow = new Date(
      now.getFullYear(),
      now.getMonth() - (MONTHLY_QUESTIONS_MONTH_COUNT - 1),
      1,
    );

    const [
      totalUsers,
      usersThisMonth,
      usersLastMonth,
      totalDocuments,
      documentsThisMonth,
      documentsLastMonth,
      totalChatSessions,
      chatSessionsThisMonth,
      chatSessionsLastMonth,
      questionsThisMonth,
      questionsLastMonth,
      tokensThisMonth,
      tokensLastMonth,
      avgResponseTimeThisMonth,
      avgResponseTimeLastMonth,
      monthlyQuestionRows,
      documentStatusRows,
      documentsInProgress,
      documentsByType,
      monthlyTokenUsage,
      monthlyResponseTime,
      topActiveUsers,
      thinkingLevelUsage,
    ] = await Promise.all([
      this.countUsers(),
      this.countUsers(startOfThisMonth),
      this.countUsers(startOfLastMonth, startOfThisMonth),
      this.countDocuments(),
      this.countDocuments(startOfThisMonth),
      this.countDocuments(startOfLastMonth, startOfThisMonth),
      this.countChatSessions(),
      this.countChatSessions(startOfThisMonth),
      this.countChatSessions(startOfLastMonth, startOfThisMonth),
      this.countQuestions(startOfThisMonth),
      this.countQuestions(startOfLastMonth, startOfThisMonth),
      this.sumTokens(startOfThisMonth),
      this.sumTokens(startOfLastMonth, startOfThisMonth),
      this.avgResponseTime(startOfThisMonth),
      this.avgResponseTime(startOfLastMonth, startOfThisMonth),
      this.aggregateMonthlyQuestions(startOfWindow),
      this.aggregateDocumentStatusBreakdown(),
      this.countDocumentsInProgress(),
      this.aggregateDocumentsByType(),
      this.aggregateMonthlyTokenUsage(startOfWindow),
      this.aggregateMonthlyResponseTime(startOfWindow),
      this.aggregateTopActiveUsers(startOfThisMonth),
      this.aggregateThinkingLevelUsage(),
    ]);

    return {
      totals: {
        users: totalUsers,
        usersGrowthPercent: growthPercent(usersThisMonth, usersLastMonth),
        documents: totalDocuments,
        documentsGrowthPercent: growthPercent(
          documentsThisMonth,
          documentsLastMonth,
        ),
        chatSessions: totalChatSessions,
        chatSessionsGrowthPercent: growthPercent(
          chatSessionsThisMonth,
          chatSessionsLastMonth,
        ),
        questionsThisMonth,
        questionsGrowthPercent: growthPercent(
          questionsThisMonth,
          questionsLastMonth,
        ),
        tokensThisMonth,
        tokensGrowthPercent: growthPercent(tokensThisMonth, tokensLastMonth),
        avgResponseTimeMsThisMonth: avgResponseTimeThisMonth,
        avgResponseTimeMsGrowthPercent:
          avgResponseTimeThisMonth === null || avgResponseTimeLastMonth === null
            ? null
            : growthPercent(avgResponseTimeThisMonth, avgResponseTimeLastMonth),
      },
      monthlyQuestions: this.fillMonthlyQuestions(
        startOfWindow,
        monthlyQuestionRows,
      ),
      documentStatusBreakdown:
        this.fillDocumentStatusBreakdown(documentStatusRows),
      documentsInProgress,
      documentsByType,
      monthlyTokenUsage: this.fillMonthlyTokenUsage(
        startOfWindow,
        monthlyTokenUsage,
      ),
      monthlyResponseTime: this.fillMonthlyResponseTime(
        startOfWindow,
        monthlyResponseTime,
      ),
      topActiveUsers,
      thinkingLevelUsage,
    };
  }

  // A drill-down for one specific month — clicking a bar/point on the
  // monthly chart above (questions/tokens/response time) to see the
  // detail broken down by day within that exact month.
  async getDailyStats(month: string): Promise<DailyStatsDto> {
    const [year, monthNum] = month.split('-').map(Number);
    const start = new Date(year, monthNum - 1, 1);
    const end = new Date(year, monthNum, 1);
    const daysInMonth = new Date(year, monthNum, 0).getDate();

    const [dailyQuestionRows, dailyTokenUsageRows, dailyResponseTimeRows] =
      await Promise.all([
        this.aggregateDailyQuestions(start, end),
        this.aggregateDailyTokenUsage(start, end),
        this.aggregateDailyResponseTime(start, end),
      ]);

    return {
      month,
      dailyQuestions: this.fillDailyQuestions(
        start,
        daysInMonth,
        dailyQuestionRows,
      ),
      dailyTokenUsage: this.fillDailyTokenUsage(
        start,
        daysInMonth,
        dailyTokenUsageRows,
      ),
      dailyResponseTime: this.fillDailyResponseTime(
        start,
        daysInMonth,
        dailyResponseTimeRows,
      ),
    };
  }

  private async aggregateDailyQuestions(
    start: Date,
    end: Date,
  ): Promise<{ date: string; count: number }[]> {
    const rows = await this.chatMessageModel.aggregate<{
      _id: string;
      count: number;
    }>([
      { $match: { role: 'user', createdAt: { $gte: start, $lt: end } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
    ]);

    return rows.map((row) => ({ date: row._id, count: row.count }));
  }

  private fillDailyQuestions(
    start: Date,
    daysInMonth: number,
    rows: { date: string; count: number }[],
  ): { date: string; count: number }[] {
    const countByDate = new Map(rows.map((row) => [row.date, row.count]));

    return Array.from({ length: daysInMonth }, (_, i) => {
      const date = new Date(start.getFullYear(), start.getMonth(), i + 1);
      const key = dayKey(date);
      return { date: key, count: countByDate.get(key) ?? 0 };
    });
  }

  private async aggregateDailyTokenUsage(
    start: Date,
    end: Date,
  ): Promise<
    { date: string; promptTokens: number; completionTokens: number }[]
  > {
    const rows = await this.chatMessageModel.aggregate<{
      _id: string;
      promptTokens: number;
      completionTokens: number;
    }>([
      { $match: { role: 'assistant', createdAt: { $gte: start, $lt: end } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          promptTokens: { $sum: '$tokenUsage.promptTokens' },
          completionTokens: {
            $sum: {
              $ifNull: [
                '$tokenUsage.answerTokens',
                '$tokenUsage.completionTokens',
              ],
            },
          },
        },
      },
    ]);

    return rows.map((row) => ({
      date: row._id,
      promptTokens: row.promptTokens,
      completionTokens: row.completionTokens,
    }));
  }

  private fillDailyTokenUsage(
    start: Date,
    daysInMonth: number,
    rows: { date: string; promptTokens: number; completionTokens: number }[],
  ): DailyTokenUsageDto[] {
    const rowByDate = new Map(rows.map((row) => [row.date, row]));

    return Array.from({ length: daysInMonth }, (_, i) => {
      const date = new Date(start.getFullYear(), start.getMonth(), i + 1);
      const key = dayKey(date);
      const row = rowByDate.get(key);
      return {
        date: key,
        promptTokens: row?.promptTokens ?? 0,
        completionTokens: row?.completionTokens ?? 0,
      };
    });
  }

  private async aggregateDailyResponseTime(
    start: Date,
    end: Date,
  ): Promise<{ date: string; avgMs: number }[]> {
    const rows = await this.chatMessageModel.aggregate<{
      _id: string;
      avgMs: number;
    }>([
      {
        $match: {
          role: 'assistant',
          createdAt: { $gte: start, $lt: end },
          responseTimeMs: { $ne: null },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          avgMs: { $avg: '$responseTimeMs' },
        },
      },
    ]);

    return rows.map((row) => ({
      date: row._id,
      avgMs: Math.round(row.avgMs),
    }));
  }

  private fillDailyResponseTime(
    start: Date,
    daysInMonth: number,
    rows: { date: string; avgMs: number }[],
  ): DailyResponseTimeDto[] {
    const avgByDate = new Map(rows.map((row) => [row.date, row.avgMs]));

    return Array.from({ length: daysInMonth }, (_, i) => {
      const date = new Date(start.getFullYear(), start.getMonth(), i + 1);
      const key = dayKey(date);
      return { date: key, avgMs: avgByDate.get(key) ?? null };
    });
  }

  private countUsers(start?: Date, end?: Date): Promise<number> {
    const qb = this.userRepository
      .createQueryBuilder('user')
      .where('user.role NOT IN (:...staffRoles)', { staffRoles: STAFF_ROLES });

    if (start) qb.andWhere('user.created_At >= :start', { start });
    if (end) qb.andWhere('user.created_At < :end', { end });

    return qb.getCount();
  }

  private countDocuments(start?: Date, end?: Date): Promise<number> {
    const qb = this.documentRepository
      .createQueryBuilder('document')
      .where('document.isDeleted = false');

    if (start) qb.andWhere('document.uploadedAt >= :start', { start });
    if (end) qb.andWhere('document.uploadedAt < :end', { end });

    return qb.getCount();
  }

  private countChatSessions(start?: Date, end?: Date): Promise<number> {
    const qb = this.chatSessionRepository.createQueryBuilder('session');

    if (start) qb.where('session.createdAt >= :start', { start });
    if (end) qb.andWhere('session.createdAt < :end', { end });

    return qb.getCount();
  }

  private countQuestions(start: Date, end?: Date): Promise<number> {
    const createdAt: Record<string, Date> = { $gte: start };
    if (end) createdAt.$lt = end;

    return this.chatMessageModel.countDocuments({
      role: 'user',
      createdAt,
    });
  }

  private async sumTokens(start: Date, end?: Date): Promise<number> {
    const createdAt: Record<string, Date> = { $gte: start };
    if (end) createdAt.$lt = end;

    const rows = await this.chatMessageModel.aggregate<{ total: number }>([
      { $match: { role: 'assistant', createdAt } },
      { $group: { _id: null, total: { $sum: '$tokenUsage.totalTokens' } } },
    ]);

    return rows[0]?.total ?? 0;
  }

  // null if no message in that month recorded a responseTimeMs (this
  // field wasn't deployed yet, or every message in the range was a
  // partial/stopped one).
  private async avgResponseTime(
    start: Date,
    end?: Date,
  ): Promise<number | null> {
    const createdAt: Record<string, Date> = { $gte: start };
    if (end) createdAt.$lt = end;

    const rows = await this.chatMessageModel.aggregate<{ avg: number }>([
      {
        $match: {
          role: 'assistant',
          createdAt,
          responseTimeMs: { $ne: null },
        },
      },
      { $group: { _id: null, avg: { $avg: '$responseTimeMs' } } },
    ]);

    return rows[0] ? Math.round(rows[0].avg) : null;
  }

  private async aggregateMonthlyQuestions(
    start: Date,
  ): Promise<{ year: number; month: number; count: number }[]> {
    const rows = await this.chatMessageModel.aggregate<{
      _id: { year: number; month: number };
      count: number;
    }>([
      { $match: { role: 'user', createdAt: { $gte: start } } },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          count: { $sum: 1 },
        },
      },
    ]);

    return rows.map((row) => ({
      year: row._id.year,
      month: row._id.month,
      count: row.count,
    }));
  }

  private fillMonthlyQuestions(
    start: Date,
    rows: { year: number; month: number; count: number }[],
  ): { month: string; count: number }[] {
    const countByKey = new Map(
      rows.map((row) => [
        `${row.year}-${String(row.month).padStart(2, '0')}`,
        row.count,
      ]),
    );

    return Array.from({ length: MONTHLY_QUESTIONS_MONTH_COUNT }, (_, i) => {
      const date = new Date(start.getFullYear(), start.getMonth() + i, 1);
      const key = monthKey(date);
      return { month: key, count: countByKey.get(key) ?? 0 };
    });
  }

  private async aggregateMonthlyTokenUsage(start: Date): Promise<
    {
      year: number;
      month: number;
      promptTokens: number;
      completionTokens: number;
    }[]
  > {
    const rows = await this.chatMessageModel.aggregate<{
      _id: { year: number; month: number };
      promptTokens: number;
      completionTokens: number;
    }>([
      { $match: { role: 'assistant', createdAt: { $gte: start } } },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          promptTokens: { $sum: '$tokenUsage.promptTokens' },
          // The field on ChatMessage.tokenUsage is named answerTokens
          // (see TokenUsage in chat-message.schema.ts) — but a message
          // written before a rename still stores it under the old name
          // completionTokens. $ifNull prefers the current field, falling
          // back to the old one when a message doesn't have it, so output
          // token figures from older months aren't lost.
          completionTokens: {
            $sum: {
              $ifNull: [
                '$tokenUsage.answerTokens',
                '$tokenUsage.completionTokens',
              ],
            },
          },
        },
      },
    ]);

    return rows.map((row) => ({
      year: row._id.year,
      month: row._id.month,
      promptTokens: row.promptTokens,
      completionTokens: row.completionTokens,
    }));
  }

  private fillMonthlyTokenUsage(
    start: Date,
    rows: {
      year: number;
      month: number;
      promptTokens: number;
      completionTokens: number;
    }[],
  ): MonthlyTokenUsageDto[] {
    const rowByKey = new Map(
      rows.map((row) => [
        `${row.year}-${String(row.month).padStart(2, '0')}`,
        row,
      ]),
    );

    return Array.from({ length: MONTHLY_QUESTIONS_MONTH_COUNT }, (_, i) => {
      const date = new Date(start.getFullYear(), start.getMonth() + i, 1);
      const key = monthKey(date);
      const row = rowByKey.get(key);
      return {
        month: key,
        promptTokens: row?.promptTokens ?? 0,
        completionTokens: row?.completionTokens ?? 0,
      };
    });
  }

  private async aggregateMonthlyResponseTime(
    start: Date,
  ): Promise<{ year: number; month: number; avgMs: number }[]> {
    const rows = await this.chatMessageModel.aggregate<{
      _id: { year: number; month: number };
      avgMs: number;
    }>([
      {
        $match: {
          role: 'assistant',
          createdAt: { $gte: start },
          responseTimeMs: { $ne: null },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          avgMs: { $avg: '$responseTimeMs' },
        },
      },
    ]);

    return rows.map((row) => ({
      year: row._id.year,
      month: row._id.month,
      avgMs: Math.round(row.avgMs),
    }));
  }

  private fillMonthlyResponseTime(
    start: Date,
    rows: { year: number; month: number; avgMs: number }[],
  ): MonthlyResponseTimeDto[] {
    const rowByKey = new Map(
      rows.map((row) => [
        `${row.year}-${String(row.month).padStart(2, '0')}`,
        row.avgMs,
      ]),
    );

    return Array.from({ length: MONTHLY_QUESTIONS_MONTH_COUNT }, (_, i) => {
      const date = new Date(start.getFullYear(), start.getMonth() + i, 1);
      const key = monthKey(date);
      return { month: key, avgMs: rowByKey.get(key) ?? null };
    });
  }

  private async aggregateDocumentStatusBreakdown(): Promise<
    { status: SettledDocumentStatus; count: number }[]
  > {
    const rows = await this.documentRepository
      .createQueryBuilder('document')
      .select('document.ingestionStatus', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('document.isDeleted = false')
      .andWhere('document.ingestionStatus IN (:...statuses)', {
        statuses: SETTLED_STATUSES,
      })
      .groupBy('document.ingestionStatus')
      .getRawMany<{ status: SettledDocumentStatus; count: string }>();

    return rows.map((row) => ({
      status: row.status,
      count: Number(row.count),
    }));
  }

  private fillDocumentStatusBreakdown(
    rows: { status: SettledDocumentStatus; count: number }[],
  ): { status: SettledDocumentStatus; count: number }[] {
    const countByStatus = new Map(rows.map((row) => [row.status, row.count]));

    return SETTLED_STATUSES.map((status) => ({
      status,
      count: countByStatus.get(status) ?? 0,
    }));
  }

  // A "live" figure replacing the pending/processing states dropped from
  // the historical chart above — pending/processing change constantly,
  // so reading them real-time here makes more sense than folding them
  // into a chart meant to show settled totals.
  private async countDocumentsInProgress(): Promise<{
    pending: number;
    processing: number;
  }> {
    const rows = await this.documentRepository
      .createQueryBuilder('document')
      .select('document.ingestionStatus', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('document.isDeleted = false')
      .andWhere('document.ingestionStatus IN (:...statuses)', {
        statuses: [
          DocumentIngestionStatus.PENDING,
          DocumentIngestionStatus.PROCESSING,
        ],
      })
      .groupBy('document.ingestionStatus')
      .getRawMany<{ status: DocumentIngestionStatus; count: string }>();

    const countByStatus = new Map(
      rows.map((row) => [row.status, Number(row.count)]),
    );

    return {
      pending: countByStatus.get(DocumentIngestionStatus.PENDING) ?? 0,
      processing: countByStatus.get(DocumentIngestionStatus.PROCESSING) ?? 0,
    };
  }

  private async aggregateDocumentsByType(): Promise<DocumentTypeCountDto[]> {
    const rows = await this.documentRepository
      .createQueryBuilder('document')
      .select('document.mimeType', 'mimeType')
      .addSelect('COUNT(*)', 'count')
      .where('document.isDeleted = false')
      .groupBy('document.mimeType')
      .getRawMany<{ mimeType: string; count: string }>();

    const countByType = new Map<DocumentTypeCountDto['fileType'], number>();
    for (const row of rows) {
      const match = FILE_TYPE_MIME_PREFIX.find(([, prefix]) =>
        row.mimeType.startsWith(prefix),
      );
      if (!match) continue;
      const [fileType] = match;
      countByType.set(
        fileType,
        (countByType.get(fileType) ?? 0) + Number(row.count),
      );
    }

    return FILE_TYPE_MIME_PREFIX.map(([fileType]) => ({
      fileType,
      count: countByType.get(fileType) ?? 0,
    }));
  }

  // "Most active" = total questions sent in the month (not the session
  // count — one long session with many questions should weigh more than
  // many short ones). Counted in Mongo (chatMessage) then mapped
  // sessionId -> user through Postgres, since the user relation only
  // exists there.
  private async aggregateTopActiveUsers(
    start: Date,
  ): Promise<TopActiveUserDto[]> {
    const sessionCounts = await this.chatMessageModel.aggregate<{
      _id: number;
      count: number;
    }>([
      { $match: { role: 'user', createdAt: { $gte: start } } },
      { $group: { _id: '$sessionId', count: { $sum: 1 } } },
    ]);

    if (sessionCounts.length === 0) return [];

    const countBySessionId = new Map(
      sessionCounts.map((row) => [row._id, row.count]),
    );

    const sessions = await this.chatSessionRepository.find({
      where: { id: In([...countBySessionId.keys()]) },
      relations: ['user'],
    });

    const byUser = new Map<
      number,
      { name: string; email: string; questionCount: number }
    >();

    for (const session of sessions) {
      // Excludes the staff — matching how countUsers() above leaves them
      // out of the total user count. An admin often chats to test
      // features themselves; counting that into "top active users" would
      // make this table misrepresent real end-user activity.
      if (!session.user || isStaffRole(session.user.role)) continue;
      const count = countBySessionId.get(session.id) ?? 0;
      const existing = byUser.get(session.user.id);
      if (existing) {
        existing.questionCount += count;
      } else {
        byUser.set(session.user.id, {
          name: session.user.name,
          email: session.user.email,
          questionCount: count,
        });
      }
    }

    return Array.from(byUser.entries())
      .map(([userId, v]) => ({ userId, ...v }))
      .sort((a, b) => b.questionCount - a.questionCount)
      .slice(0, TOP_ACTIVE_USERS_LIMIT);
  }

  // All-time (not filtered by month) — the goal is to see the overall
  // distribution of which level is chosen most, not a month-by-month
  // trend. Fetches EVERY level from Postgres (including hidden ones —
  // findAllForAdmin, not findAllActive) so a level with usage history
  // that the admin later disabled still shows up in the chart instead of
  // disappearing from the stats; a newly created level nobody has used
  // yet still shows with count=0 instead of being dropped from the list.
  private async aggregateThinkingLevelUsage(): Promise<
    ThinkingLevelUsageDto[]
  > {
    const [levels, countRows] = await Promise.all([
      this.thinkingLevelRepository.find({
        order: { sortOrder: 'ASC', id: 'ASC' },
      }),
      // Only counts messages with a thinkingLevelId attached — old
      // messages created before this feature existed
      // (thinkingLevelId=null) don't belong to any level, so they're
      // excluded right at $match, not counted in the chart.
      this.chatMessageModel.aggregate<{ _id: number; count: number }>([
        { $match: { role: 'assistant', thinkingLevelId: { $ne: null } } },
        { $group: { _id: '$thinkingLevelId', count: { $sum: 1 } } },
      ]),
    ]);

    const countById = new Map(countRows.map((row) => [row._id, row.count]));

    return levels.map((level) => ({
      thinkingLevelId: level.id,
      labelVi: level.labelVi,
      labelEn: level.labelEn,
      isActive: level.isActive,
      count: countById.get(level.id) ?? 0,
    }));
  }
}
