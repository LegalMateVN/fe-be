import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectRepository } from '@nestjs/typeorm';
import { Model } from 'mongoose';
import { Repository } from 'typeorm';
import { Role } from 'src/global/globalEnum';
import { ChatMessage } from '../chat-messages/schemas/chat-message.schema';
import { ChatSession } from '../chat-session/entities/chat-session.entity';
import { PracticeArea } from '../practice-area/entities/practice-area.entity';
import {
  AnswerStatusCountDto,
  QuestionAreaCountDto,
  QuestionStatsDto,
  UnansweredQuestionDto,
} from './dto/question-stats.dto';
import {
  AskedQuestion,
  GivenAnswer,
  pairQuestions,
  rankPhrases,
  rankRepeated,
  UNANSWERED_STATUSES,
} from './question-stats.rules';

// The phrase and repeat tables read question text rather than counting
// in the database, so they work on the newest slice of the range. Big
// enough that the whole history of a thesis-sized deployment fits, small
// enough that the screen cannot pull the whole collection into memory.
const SCAN_LIMIT = 5000;

const TOP_PHRASES = 20;
const TOP_REPEATED = 10;
const DEFAULT_UNANSWERED = 20;

// A status an older message has no value for: the field was added in
// step 9a, so questions from before it are counted apart rather than
// silently as "answered".
const UNKNOWN_STATUS = 'unknown';

// The part of every query that picks which messages count: the range, and
// clients' sessions only (see clientScope).
interface MessageScope {
  createdAt?: { $gte: Date };
  sessionId?: { $nin: number[] };
}

// Read-only statistics over the AI assistant's messages for the admin:
// what people ask, which practice areas they ask about, and what the
// assistant could not answer (the last one is the list to grow the
// document library from). Nothing here calls the AI service: the
// numbers are counted from what is already stored, so the same range
// always gives the same table.
@Injectable()
export class QuestionStatsService {
  constructor(
    @InjectModel(ChatMessage.name)
    private readonly messages: Model<ChatMessage>,
    @InjectRepository(PracticeArea)
    private readonly areas: Repository<PracticeArea>,
    @InjectRepository(ChatSession)
    private readonly sessions: Repository<ChatSession>,
  ) {}

  async getStats(days?: number): Promise<QuestionStatsDto> {
    const scope = await this.clientScope(startOf(days));
    const [questions, sessions, answers, areaRows, scanned] = await Promise.all(
      [
        this.countQuestions(scope),
        this.countSessions(scope),
        this.countByStatus(scope),
        this.countByArea(scope),
        this.recentQuestions(scope, SCAN_LIMIT),
      ],
    );

    return {
      questions,
      sessions,
      answers,
      areas: await this.withAreaNames(areaRows),
      phrases: rankPhrases(scanned, TOP_PHRASES),
      repeated: rankRepeated(scanned, TOP_REPEATED),
      scanned: scanned.length,
      scanLimit: SCAN_LIMIT,
    };
  }

  // The questions the assistant could not answer, newest first: each one
  // is a gap in the library, or a question the platform should handle
  // some other way.
  async getUnanswered(
    days?: number,
    limit = DEFAULT_UNANSWERED,
  ): Promise<UnansweredQuestionDto[]> {
    const scope = await this.clientScope(startOf(days));
    const answers = await this.messages
      .find(
        {
          role: 'assistant',
          status: { $in: UNANSWERED_STATUSES },
          ...scope,
        },
        { sessionId: 1, status: 1, practiceArea: 1, createdAt: 1 },
      )
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean<GivenAnswer[]>();
    if (answers.length === 0) return [];

    // One query for every question of the sessions involved, paired up
    // in memory (pairQuestions) — a question and its answer are separate
    // documents with no id between them.
    const oldest = answers.reduce(
      (earliest, answer) =>
        answer.createdAt < earliest ? answer.createdAt : earliest,
      answers[0].createdAt,
    );
    const asked = await this.messages
      .find(
        {
          role: 'user',
          sessionId: { $in: [...new Set(answers.map((a) => a.sessionId))] },
          // A question is never later than the answer to it; the window
          // leaves room for the ones asked before the range started.
          createdAt: { $gte: addDays(oldest, -1) },
        },
        { sessionId: 1, content: 1, createdAt: 1 },
      )
      .lean<AskedQuestion[]>();

    const names = await this.areaNames();
    return pairQuestions(answers, asked).map((paired) => ({
      question: paired.question,
      status: paired.status ?? UNKNOWN_STATUS,
      areaSlug: paired.practiceArea,
      areaName: paired.practiceArea
        ? (names.get(paired.practiceArea)?.name ?? null)
        : null,
      areaNameEn: paired.practiceArea
        ? (names.get(paired.practiceArea)?.nameEn ?? null)
        : null,
      askedAt: paired.askedAt,
    }));
  }

  // Only clients' questions: a lawyer or admin asking the assistant about
  // their own data ("thu nhập tháng này") is not what the public asks,
  // and would crowd the tables (staff-ai-assistant.md §7). Messages carry
  // only their session id, so the few staff sessions are looked up and
  // left out.
  private async clientScope(since: Date | null): Promise<MessageScope> {
    const staff = await this.sessions
      .createQueryBuilder('session')
      .withDeleted()
      .innerJoin('session.user', 'owner')
      .where('owner.role != :client', { client: Role.USER })
      .select('session.id', 'id')
      .getRawMany<{ id: number }>();
    return {
      ...(since ? { createdAt: { $gte: since } } : {}),
      ...(staff.length
        ? { sessionId: { $nin: staff.map((row) => Number(row.id)) } }
        : {}),
    };
  }

  private countQuestions(scope: MessageScope): Promise<number> {
    return this.messages.countDocuments({ role: 'user', ...scope });
  }

  private async countSessions(scope: MessageScope): Promise<number> {
    const [row] = await this.messages.aggregate<{ sessions: number }>([
      { $match: { role: 'user', ...scope } },
      { $group: { _id: '$sessionId' } },
      { $count: 'sessions' },
    ]);
    return row?.sessions ?? 0;
  }

  private async countByStatus(
    scope: MessageScope,
  ): Promise<AnswerStatusCountDto[]> {
    const rows = await this.messages.aggregate<{
      _id: string | null;
      count: number;
    }>([
      { $match: { role: 'assistant', ...scope } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);
    return rows.map((row) => ({
      status: row._id ?? UNKNOWN_STATUS,
      count: row.count,
    }));
  }

  private async countByArea(scope: MessageScope): Promise<
    {
      slug: string;
      count: number;
      unanswered: number;
    }[]
  > {
    const rows = await this.messages.aggregate<{
      _id: string;
      count: number;
      unanswered: number;
    }>([
      {
        $match: {
          role: 'assistant',
          practiceArea: { $ne: null },
          ...scope,
        },
      },
      {
        $group: {
          _id: '$practiceArea',
          count: { $sum: 1 },
          unanswered: {
            $sum: {
              $cond: [{ $in: ['$status', UNANSWERED_STATUSES] }, 1, 0],
            },
          },
        },
      },
      { $sort: { count: -1 } },
    ]);
    return rows.map((row) => ({
      slug: row._id,
      count: row.count,
      unanswered: row.unanswered,
    }));
  }

  // Newest first, because that is the slice worth reading when there are
  // more questions than SCAN_LIMIT.
  private async recentQuestions(
    scope: MessageScope,
    limit: number,
  ): Promise<AskedQuestion[]> {
    return this.messages
      .find(
        { role: 'user', ...scope },
        { sessionId: 1, content: 1, createdAt: 1 },
      )
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean<AskedQuestion[]>();
  }

  private async withAreaNames(
    rows: { slug: string; count: number; unanswered: number }[],
  ): Promise<QuestionAreaCountDto[]> {
    const names = await this.areaNames();
    return rows.map((row) => ({
      slug: row.slug,
      name: names.get(row.slug)?.name ?? null,
      nameEn: names.get(row.slug)?.nameEn ?? null,
      count: row.count,
      unanswered: row.unanswered,
    }));
  }

  private async areaNames(): Promise<
    Map<string, { name: string; nameEn: string }>
  > {
    const areas = await this.areas.find({
      select: { slug: true, name: true, nameEn: true },
    });
    return new Map(
      areas.map((area) => [
        area.slug,
        { name: area.name, nameEn: area.nameEn },
      ]),
    );
  }
}

function startOf(days: number | undefined): Date | null {
  return days ? addDays(new Date(), -days) : null;
}

function addDays(from: Date, days: number): Date {
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
}
