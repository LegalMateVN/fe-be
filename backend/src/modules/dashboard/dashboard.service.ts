import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectRepository } from '@nestjs/typeorm';
import { Model } from 'mongoose';
import { Repository } from 'typeorm';
import { Role } from 'src/global/globalEnum';
import { ChatMessage } from '../chat-messages/schemas/chat-message.schema';
import { ChatSession } from '../chat-session/entities/chat-session.entity';
import { Document } from '../document/entities/document.entity';
import { DocumentIngestionStatus } from '../document/enums/documentIngestionStatus.enum';
import { User } from '../user/entities/user.entity';
import { DashboardStatsDto } from './dto/dashboard-stats.dto';

const MONTHLY_QUESTIONS_MONTH_COUNT = 6;

// null = không có dữ liệu tháng trước để so sánh ("Mới") — khác 0%, tránh
// hiểu nhầm là "không tăng trưởng" khi thực ra chưa từng có dữ liệu.
function growthPercent(current: number, previous: number): number | null {
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }

  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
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
      monthlyQuestionRows,
      documentStatusRows,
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
      this.aggregateMonthlyQuestions(startOfWindow),
      this.aggregateDocumentStatusBreakdown(),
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
      },
      monthlyQuestions: this.fillMonthlyQuestions(
        startOfWindow,
        monthlyQuestionRows,
      ),
      documentStatusBreakdown:
        this.fillDocumentStatusBreakdown(documentStatusRows),
    };
  }

  private countUsers(start?: Date, end?: Date): Promise<number> {
    const qb = this.userRepository
      .createQueryBuilder('user')
      .where('user.role != :adminRole', { adminRole: Role.ADMIN });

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

  private async aggregateDocumentStatusBreakdown(): Promise<
    { status: DocumentIngestionStatus; count: number }[]
  > {
    const rows = await this.documentRepository
      .createQueryBuilder('document')
      .select('document.ingestionStatus', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('document.isDeleted = false')
      .groupBy('document.ingestionStatus')
      .getRawMany<{ status: DocumentIngestionStatus; count: string }>();

    return rows.map((row) => ({
      status: row.status,
      count: Number(row.count),
    }));
  }

  private fillDocumentStatusBreakdown(
    rows: { status: DocumentIngestionStatus; count: number }[],
  ): { status: DocumentIngestionStatus; count: number }[] {
    const countByStatus = new Map(rows.map((row) => [row.status, row.count]));

    return Object.values(DocumentIngestionStatus).map((status) => ({
      status,
      count: countByStatus.get(status) ?? 0,
    }));
  }
}
