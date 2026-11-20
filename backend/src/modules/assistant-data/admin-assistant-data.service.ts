import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository, SelectQueryBuilder } from 'typeorm';
import { Role } from 'src/global/globalEnum';
import {
  ConsultationService,
  whereAwaitingOutcome,
} from '../consultation/consultation.service';
import { Consultation } from '../consultation/entities/consultation.entity';
import { ConsultationStatus } from '../consultation/enums/consultation.enums';
import { Document } from '../document/entities/document.entity';
import { DocumentIngestionStatus } from '../document/enums/documentIngestionStatus.enum';
import { FinanceService } from '../finance/finance.service';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { LawyerVerificationRequest } from '../lawyer/entities/lawyer-verification-request.entity';
import {
  VerificationRequestStatus,
  VerificationRequestType,
  VerificationStatus,
} from '../lawyer/enums/lawyer.enums';
import { PracticeArea } from '../practice-area/entities/practice-area.entity';
import { QuestionStatsService } from '../question-stats/question-stats.service';
import { Report } from '../report/entities/report.entity';
import { OPEN_REPORT_STATUSES } from '../report/enums/report.enums';
import { User } from '../user/entities/user.entity';
import { WalletTransaction } from '../wallet/entities/wallet-transaction.entity';
import { Wallet } from '../wallet/entities/wallet.entity';
import {
  TransactionDirection,
  WalletTransactionType,
} from '../wallet/enums/wallet.enums';
import { WithdrawalRequest } from '../withdrawal/entities/withdrawal-request.entity';
import { WithdrawalStatus } from '../withdrawal/enums/withdrawal.enums';
import {
  DateRange,
  excerpt,
  resolveRange,
  vietnamDateTime,
} from './assistant-data.rules';
import {
  FinanceQueryDto,
  TopLawyersQueryDto,
} from './dto/admin-assistant-data.dto';

// How much free text reaches the model (staff-ai-assistant.md §4: it is
// data someone else wrote, and a case is recognised from its first lines).
const TEXT_CHARS = 300;
// Rows per queue in "what needs doing": the counts are always whole.
const QUEUE_ROWS = 10;
const RECENT_FAILED_DOCUMENTS = 10;
const UNANSWERED_ROWS = 10;
const STATS_ROWS = 10;
const MATCHED_USERS = 5;
const DAY_MS = 86_400_000;

// Pages of the admin portal the answer links to ("Xem chi tiết").
const ADMIN = {
  dashboard: '/admin/dashboard',
  finance: '/admin/finance',
  withdrawals: '/admin/withdrawals',
  users: '/admin/users',
  documents: '/admin/documents',
  questions: '/admin/questions',
  practiceAreas: '/admin/practice-areas',
  overdue: '/admin/consultations?tab=overdue',
  lawyer: (profileId: number) => `/admin/lawyers/${profileId}`,
  report: (id: number) => `/admin/reports/${id}`,
  consultation: (slug: string) => `/admin/consultations/${slug}`,
};

// The ledger moves money twice per transfer (out of one wallet, into
// another); each flow is counted on one side only so nothing doubles.
const FLOWS: {
  key: string;
  type: WalletTransactionType;
  direction: TransactionDirection;
}[] = [
  // Clients' money in from PayOS/MoMo.
  {
    key: 'topup',
    type: WalletTransactionType.TOPUP,
    direction: TransactionDirection.CREDIT,
  },
  // Prices put into ESCROW at booking.
  {
    key: 'booked',
    type: WalletTransactionType.CONSULTATION_HOLD,
    direction: TransactionDirection.CREDIT,
  },
  // Earnings released to lawyers after a consultation.
  {
    key: 'releasedToLawyers',
    type: WalletTransactionType.CONSULTATION_RELEASE,
    direction: TransactionDirection.CREDIT,
  },
  // Fees into PLATFORM_REVENUE (consultations and withdrawals).
  {
    key: 'platformFee',
    type: WalletTransactionType.PLATFORM_FEE,
    direction: TransactionDirection.CREDIT,
  },
  // Money back into clients' wallets (cancellations, disputes).
  {
    key: 'refundedToClients',
    type: WalletTransactionType.CONSULTATION_REFUND,
    direction: TransactionDirection.CREDIT,
  },
  // Paid out to bank accounts.
  {
    key: 'withdrawalPayout',
    type: WalletTransactionType.WITHDRAWAL_PAYOUT,
    direction: TransactionDirection.DEBIT,
  },
];

// What the AI assistant reads for an admin about the whole platform
// (staff-ai-assistant.md §11). Read-only, and every figure comes from the
// same service or the same query as the admin screen it links to, so the
// chat and the screen never disagree.
@Injectable()
export class AdminAssistantDataService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Consultation)
    private readonly consultationRepository: Repository<Consultation>,
    @InjectRepository(LawyerProfile)
    private readonly profileRepository: Repository<LawyerProfile>,
    @InjectRepository(LawyerVerificationRequest)
    private readonly verificationRepository: Repository<LawyerVerificationRequest>,
    @InjectRepository(Report)
    private readonly reportRepository: Repository<Report>,
    @InjectRepository(WithdrawalRequest)
    private readonly withdrawalRepository: Repository<WithdrawalRequest>,
    @InjectRepository(WalletTransaction)
    private readonly transactionRepository: Repository<WalletTransaction>,
    @InjectRepository(Wallet)
    private readonly walletRepository: Repository<Wallet>,
    @InjectRepository(Document)
    private readonly documentRepository: Repository<Document>,
    @InjectRepository(PracticeArea)
    private readonly areaRepository: Repository<PracticeArea>,
    private readonly financeService: FinanceService,
    private readonly questionStatsService: QuestionStatsService,
    private readonly consultationService: ConsultationService,
  ) {}

  // Who joined, which lawyers were approved, how many consultations were
  // booked in the range, and the platform's size now.
  async overview(from: string | undefined, to: string | undefined, now: Date) {
    const range = resolveRange(from, to, now);
    const profilesIn = (status: VerificationStatus) =>
      this.profileRepository
        .createQueryBuilder('profile')
        .innerJoin('profile.user', 'user')
        .where('profile.verificationStatus = :status', { status })
        .getCount();
    const [newUsers, totals, approved, approvedNow, pendingNow, booked] =
      await Promise.all([
        this.countUsersByRole(range),
        this.countUsersByRole(null),
        this.inRange(
          this.profileRepository
            .createQueryBuilder('profile')
            .innerJoin('profile.user', 'user'),
          'profile.approvedAt',
          range,
        ).getCount(),
        profilesIn(VerificationStatus.APPROVED),
        profilesIn(VerificationStatus.PENDING),
        this.inRange(
          this.consultationRepository.createQueryBuilder('consultation'),
          'consultation.createdAt',
          range,
        )
          .select('consultation.status', 'status')
          .addSelect('COUNT(*)', 'count')
          .addSelect('COALESCE(SUM(consultation.price), 0)', 'value')
          .groupBy('consultation.status')
          .getRawMany<{
            status: ConsultationStatus;
            count: string;
            value: string;
          }>(),
      ]);

    return {
      range: rangeOut(range),
      newAccounts: newUsers,
      accountsNow: totals,
      lawyers: {
        approvedInRange: approved,
        approvedNow,
        waitingForReview: pendingNow,
      },
      // By when they were booked, whatever has happened to them since.
      consultationsBooked: {
        total: sum(booked.map((row) => Number(row.count))),
        bookedValue: sum(booked.map((row) => Number(row.value))),
        byCurrentStatus: Object.fromEntries(
          booked.map((row) => [row.status, Number(row.count)]),
        ),
      },
      link: ADMIN.dashboard,
    };
  }

  // The finance screen's figures (all time, right now) plus the money that
  // moved in each period of the range.
  async finance(query: FinanceQueryDto, now: Date) {
    const range = resolveRange(query.from, query.to, now);
    const period = `to_char(date_trunc('${query.groupBy}', row.createdAt AT TIME ZONE 'Asia/Ho_Chi_Minh'), '${query.groupBy === 'month' ? 'YYYY-MM' : 'YYYY-MM-DD'}')`;
    const [summary, rows] = await Promise.all([
      this.financeService.getSummary(),
      this.inRange(
        this.transactionRepository.createQueryBuilder('row'),
        'row.createdAt',
        range,
      )
        .select(period, 'period')
        .addSelect('row.type', 'type')
        .addSelect('row.direction', 'direction')
        .addSelect('SUM(row.amount)', 'total')
        .groupBy('period')
        .addGroupBy('row.type')
        .addGroupBy('row.direction')
        .orderBy('period', 'ASC')
        .getRawMany<{
          period: string;
          type: WalletTransactionType;
          direction: TransactionDirection;
          total: string;
        }>(),
    ]);

    const byPeriod = new Map<string, Record<string, number>>();
    for (const row of rows) {
      const flow = FLOWS.find(
        (f) => f.type === row.type && f.direction === row.direction,
      );
      if (!flow) continue;
      const totals = byPeriod.get(row.period) ?? emptyFlows();
      totals[flow.key] += Number(row.total);
      byPeriod.set(row.period, totals);
    }
    const periods = [...byPeriod.entries()].map(([name, totals]) => ({
      period: name,
      ...totals,
    }));
    const rangeTotals = emptyFlows();
    for (const totals of byPeriod.values()) {
      for (const key of Object.keys(totals)) rangeTotals[key] += totals[key];
    }

    return {
      range: rangeOut(range),
      groupBy: query.groupBy,
      now: summary,
      inRange: rangeTotals,
      periods,
      link: ADMIN.finance,
    };
  }

  // "What do I have to do today": every queue an admin works through,
  // oldest first, with how long each item has waited.
  async pending(now: Date) {
    const [profiles, updates, withdrawals, processing, reports, overdue] =
      await Promise.all([
        this.profileRepository
          .createQueryBuilder('profile')
          .innerJoinAndSelect('profile.user', 'user')
          .where('profile.verificationStatus = :pending', {
            pending: VerificationStatus.PENDING,
          })
          .orderBy('profile.submittedAt', 'ASC')
          .getMany(),
        this.verificationRepository
          .createQueryBuilder('request')
          .innerJoinAndSelect('request.lawyerProfile', 'profile')
          .innerJoinAndSelect('profile.user', 'user')
          .where('request.type = :update AND request.status = :pending', {
            update: VerificationRequestType.UPDATE,
            pending: VerificationRequestStatus.PENDING,
          })
          .orderBy('request.submittedAt', 'ASC')
          .getMany(),
        this.withdrawalRepository
          .createQueryBuilder('request')
          .withDeleted()
          .innerJoinAndSelect('request.user', 'user')
          .where('request.status = :pending', {
            pending: WithdrawalStatus.PENDING,
          })
          .orderBy('request.createdAt', 'ASC')
          .getMany(),
        this.withdrawalRepository.count({
          where: { status: WithdrawalStatus.PROCESSING },
        }),
        this.reportRepository
          .createQueryBuilder('report')
          .withDeleted()
          .innerJoinAndSelect('report.reporter', 'reporter')
          .innerJoinAndSelect('report.lawyerProfile', 'lawyerProfile')
          .innerJoinAndSelect('lawyerProfile.user', 'lawyer')
          .where('report.status IN (:...open)', { open: OPEN_REPORT_STATUSES })
          .orderBy('report.createdAt', 'ASC')
          .getMany(),
        whereAwaitingOutcome(
          this.consultationRepository
            .createQueryBuilder('consultation')
            .withDeleted()
            .innerJoinAndSelect('consultation.user', 'client')
            .innerJoinAndSelect('consultation.lawyerProfile', 'lawyerProfile')
            .innerJoinAndSelect('lawyerProfile.user', 'lawyer'),
          now,
        )
          .orderBy('consultation.endAt', 'ASC')
          .getMany(),
      ]);

    const waited = (since: Date | null) =>
      since ? Math.floor((now.getTime() - since.getTime()) / DAY_MS) : null;

    return {
      lawyerProfiles: {
        count: profiles.length,
        items: profiles.slice(0, QUEUE_ROWS).map((profile) => ({
          lawyer: profile.user.name,
          submittedAt: profile.submittedAt
            ? vietnamDateTime(profile.submittedAt)
            : null,
          daysWaiting: waited(profile.submittedAt),
          link: ADMIN.lawyer(profile.id),
        })),
      },
      credentialUpdates: {
        count: updates.length,
        items: updates.slice(0, QUEUE_ROWS).map((request) => ({
          lawyer: request.lawyerProfile.user.name,
          submittedAt: vietnamDateTime(request.submittedAt),
          daysWaiting: waited(request.submittedAt),
          link: ADMIN.lawyer(request.lawyerProfileId),
        })),
      },
      withdrawals: {
        count: withdrawals.length,
        amount: sum(withdrawals.map((request) => request.amount)),
        // Sent to PayOS, waiting for the bank: nothing to do but watch.
        processingCount: processing,
        items: withdrawals.slice(0, QUEUE_ROWS).map((request) => ({
          requester: request.user.name,
          role: request.user.role,
          amount: request.amount,
          requestedAt: vietnamDateTime(request.createdAt),
          daysWaiting: waited(request.createdAt),
        })),
        link: ADMIN.withdrawals,
      },
      reports: {
        count: reports.length,
        countByCategory: countBy(reports, (report) => report.category),
        items: reports.slice(0, QUEUE_ROWS).map((report) => ({
          category: report.category,
          status: report.status,
          lawyer: report.lawyerProfile.user.name,
          reporter: report.reporter.name,
          openedAt: vietnamDateTime(report.createdAt),
          daysWaiting: waited(report.createdAt),
          description: excerpt(report.description, TEXT_CHARS),
          link: ADMIN.report(report.id),
        })),
      },
      // Time is up, no outcome: the price stays in ESCROW until someone acts.
      overdueConsultations: {
        count: overdue.length,
        heldAmount: sum(overdue.map((row) => row.price)),
        items: overdue.slice(0, QUEUE_ROWS).map((row) => ({
          client: row.user.name,
          lawyer: row.lawyerProfile.user.name,
          service: row.serviceName,
          endedAt: vietnamDateTime(row.endAt),
          price: row.price,
          link: ADMIN.consultation(row.slug),
        })),
        link: ADMIN.overdue,
      },
    };
  }

  // The lawyers ranked by what they earned (the ledger, as on their
  // earnings page), by consultations completed in the range, or by their
  // current rating.
  async topLawyers(query: TopLawyersQueryDto, now: Date) {
    const range = resolveRange(query.from, query.to, now);
    const ranked = await this.rankLawyers(query, range);
    const profiles = ranked.length
      ? await this.profileRepository
          .createQueryBuilder('profile')
          .innerJoinAndSelect('profile.user', 'user')
          .where('profile.id IN (:...ids)', {
            ids: ranked.map((row) => row.profileId),
          })
          .getMany()
      : [];
    const byId = new Map(profiles.map((profile) => [profile.id, profile]));

    return {
      range: query.metric === 'rating' ? null : rangeOut(range),
      metric: query.metric,
      items: ranked.flatMap((row, index) => {
        const profile = byId.get(row.profileId);
        if (!profile) return [];
        return [
          {
            rank: index + 1,
            lawyer: profile.user.name,
            value: row.value,
            avgRating: profile.avgRating,
            reviewCount: profile.reviewCount,
            // All time, whatever the range: the profile's own counter.
            completedAllTime: profile.completedCount,
            link: ADMIN.lawyer(profile.id),
          },
        ];
      }),
    };
  }

  // Per practice area: what people asked the AI, what they booked, and how
  // many approved lawyers can take it, over the last `days`.
  async areas(days: number, now: Date) {
    const since = new Date(now.getTime() - days * DAY_MS);
    const [areas, stats, booked, lawyers] = await Promise.all([
      this.areaRepository.find({
        where: { isActive: true },
        order: { sortOrder: 'ASC', id: 'ASC' },
      }),
      this.questionStatsService.getStats(days),
      this.consultationRepository
        .createQueryBuilder('consultation')
        .innerJoin('consultation.service', 'service')
        .where('consultation.createdAt >= :since', { since })
        .select('service.practiceAreaId', 'areaId')
        .addSelect('COUNT(*)', 'count')
        .groupBy('service.practiceAreaId')
        .getRawMany<{ areaId: number; count: string }>(),
      this.profileRepository
        .createQueryBuilder('profile')
        .innerJoin('profile.user', 'user')
        .innerJoin('profile.practiceAreas', 'area')
        .where('profile.verificationStatus = :approved', {
          approved: VerificationStatus.APPROVED,
        })
        .select('area.id', 'areaId')
        .addSelect('COUNT(DISTINCT profile.id)', 'count')
        .groupBy('area.id')
        .getRawMany<{ areaId: number; count: string }>(),
    ]);
    const questions = new Map(stats.areas.map((row) => [row.slug, row]));
    const bookedBy = new Map(
      booked.map((row) => [Number(row.areaId), Number(row.count)]),
    );
    const lawyersBy = new Map(
      lawyers.map((row) => [Number(row.areaId), Number(row.count)]),
    );

    return {
      days,
      items: areas.map((area) => ({
        area: area.name,
        aiQuestions: questions.get(area.slug)?.count ?? 0,
        aiUnanswered: questions.get(area.slug)?.unanswered ?? 0,
        consultationsBooked: bookedBy.get(area.id) ?? 0,
        approvedLawyers: lawyersBy.get(area.id) ?? 0,
      })),
      // Questions the AI could not tie to an area are not in any row.
      aiQuestionsTotal: stats.questions,
      links: [ADMIN.questions, ADMIN.practiceAreas],
    };
  }

  // One consultation as the admin's detail page shows it: both people,
  // where the money is, the outcome, the review, the reports and the log.
  async consultation(slug: string) {
    const detail = await this.consultationService.findOneForAdmin(slug);
    return {
      client: detail.client.name,
      clientDeleted: detail.client.isDeleted,
      lawyer: detail.lawyer.name,
      service: detail.serviceName,
      mode: detail.mode,
      channel: detail.channel,
      status: detail.status,
      settlementStatus: detail.settlementStatus,
      startAt: vietnamDateTime(detail.startAt),
      endAt: vietnamDateTime(detail.endAt),
      bookedAt: vietnamDateTime(detail.createdAt),
      price: detail.price,
      platformFee: detail.platformFee,
      lawyerEarning: detail.lawyerEarning,
      settleAt: detail.settleAt ? vietnamDateTime(detail.settleAt) : null,
      overdueSince: detail.overdueSince
        ? vietnamDateTime(detail.overdueSince)
        : null,
      cancelledBy: detail.cancelledBy,
      cancelReason: excerpt(detail.cancelReason, TEXT_CHARS),
      problem: excerpt(detail.problemDescription, TEXT_CHARS),
      outcome: detail.outcome
        ? {
            summary: excerpt(detail.outcome.summary, TEXT_CHARS),
            submittedAt: vietnamDateTime(detail.outcome.submittedAt),
          }
        : null,
      review: detail.review
        ? {
            rating: detail.review.rating,
            comment: excerpt(detail.review.comment, TEXT_CHARS),
            isHidden: detail.review.isHidden,
          }
        : null,
      reports: detail.reports.map((report) => ({
        category: report.category,
        status: report.status,
        description: excerpt(report.description, TEXT_CHARS),
        refundAmount: report.refundAmount,
        openedAt: vietnamDateTime(report.createdAt),
        link: ADMIN.report(report.id),
      })),
      events: detail.events.map((event) => ({
        type: event.type,
        actor: event.actor,
        at: vietnamDateTime(event.createdAt),
      })),
      link: ADMIN.consultation(detail.slug),
    };
  }

  // Accounts by exact email, or by part of the name: what support needs
  // before opening the account — role, state, wallet, consultations.
  async users(query: string) {
    const text = query.trim();
    const qb = this.userRepository
      .createQueryBuilder('user')
      .withDeleted()
      .orderBy('user.created_At', 'DESC')
      .take(MATCHED_USERS);
    if (text.includes('@')) {
      qb.where('LOWER(user.email) = LOWER(:text)', { text });
    } else {
      qb.where('user.name ILIKE :pattern', {
        pattern: `%${text.replace(/[\\%_]/g, '\\$&')}%`,
      });
    }
    const users = await qb.getMany();
    if (!users.length) return { query: text, items: [] };

    const ids = users.map((user) => user.id);
    const [wallets, profiles, asClient, asLawyer] = await Promise.all([
      this.walletRepository
        .createQueryBuilder('wallet')
        .where('wallet.userId IN (:...ids)', { ids })
        .getMany(),
      this.profileRepository
        .createQueryBuilder('profile')
        .withDeleted()
        .where('profile.userId IN (:...ids)', { ids })
        .getMany(),
      this.countConsultations('consultation.userId', ids),
      this.countConsultations('lawyerProfile.userId', ids),
    ]);
    const walletOf = new Map(wallets.map((wallet) => [wallet.userId, wallet]));
    const profileOf = new Map(
      profiles.map((profile) => [profile.userId, profile]),
    );

    return {
      query: text,
      items: users.map((user) => {
        const wallet = walletOf.get(user.id);
        const profile = profileOf.get(user.id);
        return {
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          active: user.isActive,
          deletedAt: user.deletedAt ? vietnamDateTime(user.deletedAt) : null,
          deletionReason: user.deletionReason,
          joinedAt: vietnamDateTime(user.created_At),
          wallet: wallet
            ? { balance: wallet.balance, pending: wallet.pendingBalance }
            : null,
          consultationsAsClient: asClient.get(user.id) ?? 0,
          lawyer: profile
            ? {
                verificationStatus: profile.verificationStatus,
                avgRating: profile.avgRating,
                reviewCount: profile.reviewCount,
                consultations: asLawyer.get(user.id) ?? 0,
                noShowCount: profile.noShowCount,
              }
            : null,
          link: profile ? ADMIN.lawyer(profile.id) : ADMIN.users,
        };
      }),
    };
  }

  // The document library: how many documents per ingestion state, which
  // ones failed and why, which are still being read.
  async documents() {
    const live = () =>
      this.documentRepository
        .createQueryBuilder('document')
        .where('document.isDeleted = false');
    const [byStatus, byValidity, failed, inProgress] = await Promise.all([
      live()
        .select('document.ingestionStatus', 'status')
        .addSelect('COUNT(*)', 'count')
        .groupBy('document.ingestionStatus')
        .getRawMany<{ status: DocumentIngestionStatus; count: string }>(),
      live()
        .select('document.validityStatus', 'status')
        .addSelect('COUNT(*)', 'count')
        .groupBy('document.validityStatus')
        .getRawMany<{ status: string; count: string }>(),
      live()
        .andWhere('document.ingestionStatus = :failed', {
          failed: DocumentIngestionStatus.FAILED,
        })
        .orderBy('document.updatedAt', 'DESC')
        .take(RECENT_FAILED_DOCUMENTS)
        .getMany(),
      live()
        .andWhere('document.ingestionStatus IN (:...busy)', {
          busy: [
            DocumentIngestionStatus.PENDING,
            DocumentIngestionStatus.PROCESSING,
          ],
        })
        .orderBy('document.updatedAt', 'ASC')
        .take(RECENT_FAILED_DOCUMENTS)
        .getMany(),
    ]);
    const counts = Object.fromEntries(
      byStatus.map((row) => [row.status, Number(row.count)]),
    );

    return {
      total: sum(byStatus.map((row) => Number(row.count))),
      byIngestionStatus: counts,
      byValidity: Object.fromEntries(
        byValidity.map((row) => [row.status, Number(row.count)]),
      ),
      failed: failed.map((document) => ({
        title: document.title,
        error: excerpt(document.ingestionError, TEXT_CHARS),
        updatedAt: vietnamDateTime(document.updatedAt),
      })),
      inProgress: inProgress.map((document) => ({
        title: document.title,
        status: document.ingestionStatus,
        progress: document.totalChunks
          ? `${document.processedChunks}/${document.totalChunks}`
          : null,
      })),
      link: ADMIN.documents,
    };
  }

  // The question-stats screen in short: how many, how they were answered,
  // what is asked most, and the latest questions the AI could not answer.
  async questions(days: number) {
    const [stats, unanswered] = await Promise.all([
      this.questionStatsService.getStats(days),
      this.questionStatsService.getUnanswered(days, UNANSWERED_ROWS),
    ]);
    return {
      days,
      questions: stats.questions,
      sessions: stats.sessions,
      answers: Object.fromEntries(
        stats.answers.map((row) => [row.status, row.count]),
      ),
      topAreas: stats.areas.slice(0, STATS_ROWS).map((row) => ({
        area: row.name ?? row.slug,
        questions: row.count,
        unanswered: row.unanswered,
      })),
      topPhrases: stats.phrases.slice(0, STATS_ROWS),
      repeated: stats.repeated.slice(0, STATS_ROWS),
      latestUnanswered: unanswered.map((row) => ({
        question: excerpt(row.question, TEXT_CHARS),
        status: row.status,
        area: row.areaName,
        askedAt: vietnamDateTime(row.askedAt),
      })),
      link: ADMIN.questions,
    };
  }

  private async rankLawyers(
    query: TopLawyersQueryDto,
    range: DateRange,
  ): Promise<{ profileId: number; value: number }[]> {
    if (query.metric === 'rating') {
      const rows = await this.profileRepository
        .createQueryBuilder('profile')
        .innerJoin('profile.user', 'user')
        .where('profile.verificationStatus = :approved', {
          approved: VerificationStatus.APPROVED,
        })
        .andWhere('profile.reviewCount > 0')
        .orderBy('profile.avgRating', 'DESC')
        .addOrderBy('profile.reviewCount', 'DESC')
        .take(query.limit)
        .getMany();
      return rows.map((row) => ({ profileId: row.id, value: row.avgRating }));
    }

    if (query.metric === 'consultations') {
      const rows = await this.inRange(
        this.consultationRepository
          .createQueryBuilder('consultation')
          // Deleted lawyers (TypeORM leaves them out of the join) are not
          // ranked: the admin can't act on them, and the list stays full.
          .innerJoin('consultation.lawyerProfile', 'lawyerProfile')
          .innerJoin('lawyerProfile.user', 'lawyer'),
        'consultation.completedAt',
        range,
      )
        .andWhere('consultation.status = :completed', {
          completed: ConsultationStatus.COMPLETED,
        })
        .select('consultation.lawyerProfileId', 'profileId')
        .addSelect('COUNT(*)', 'value')
        .groupBy('consultation.lawyerProfileId')
        .orderBy('value', 'DESC')
        .limit(query.limit)
        .getRawMany<{ profileId: number; value: string }>();
      return rows.map((row) => ({
        profileId: Number(row.profileId),
        value: Number(row.value),
      }));
    }

    // Earnings: releases into the lawyer's wallet minus what a dispute took
    // back, as EarningsService.getPeriodTotals counts them.
    const rows = await this.inRange(
      this.transactionRepository
        .createQueryBuilder('row')
        .innerJoin('row.wallet', 'wallet')
        .innerJoin('wallet.user', 'lawyer')
        .innerJoin(LawyerProfile, 'profile', 'profile.userId = lawyer.id'),
      'row.createdAt',
      range,
    )
      .andWhere(
        new Brackets((where) =>
          where
            .where('row.type = :release AND row.direction = :credit')
            .orWhere('row.type = :refund AND row.direction = :debit'),
        ),
      )
      .setParameters({
        release: WalletTransactionType.CONSULTATION_RELEASE,
        refund: WalletTransactionType.CONSULTATION_REFUND,
        credit: TransactionDirection.CREDIT,
        debit: TransactionDirection.DEBIT,
      })
      .select('profile.id', 'profileId')
      .addSelect(
        `SUM(CASE WHEN row.direction = :credit THEN row.amount ELSE -row.amount END)`,
        'value',
      )
      .groupBy('profile.id')
      .orderBy('value', 'DESC')
      .limit(query.limit)
      .getRawMany<{ profileId: number; value: string }>();
    return rows.map((row) => ({
      profileId: Number(row.profileId),
      value: Number(row.value),
    }));
  }

  // New accounts per role in the range, or every account per role now
  // (deleted ones left out by TypeORM).
  private async countUsersByRole(range: DateRange | null) {
    const qb = this.userRepository
      .createQueryBuilder('user')
      .select('user.role', 'role')
      .addSelect('COUNT(*)', 'count')
      .groupBy('user.role');
    if (range) this.inRange(qb, 'user.created_At', range);
    const rows = await qb.getRawMany<{ role: Role; count: string }>();
    const of = (role: Role) =>
      Number(rows.find((row) => row.role === role)?.count ?? 0);
    return {
      clients: of(Role.USER),
      lawyers: of(Role.LAWYER),
      admins: of(Role.ADMIN),
    };
  }

  private async countConsultations(
    column: 'consultation.userId' | 'lawyerProfile.userId',
    ids: number[],
  ): Promise<Map<number, number>> {
    const rows = await this.consultationRepository
      .createQueryBuilder('consultation')
      .innerJoin('consultation.lawyerProfile', 'lawyerProfile')
      .where(`${column} IN (:...ids)`, { ids })
      .select(column, 'userId')
      .addSelect('COUNT(*)', 'count')
      .groupBy(column)
      .getRawMany<{ userId: number; count: string }>();
    return new Map(rows.map((row) => [Number(row.userId), Number(row.count)]));
  }

  private inRange<T extends object>(
    qb: SelectQueryBuilder<T>,
    column: string,
    range: DateRange,
  ): SelectQueryBuilder<T> {
    return qb
      .andWhere(`${column} >= :rangeStart`, { rangeStart: range.start })
      .andWhere(`${column} < :rangeEnd`, { rangeEnd: range.end });
  }
}

function emptyFlows(): Record<string, number> {
  return Object.fromEntries(FLOWS.map((flow) => [flow.key, 0]));
}

function rangeOut(range: DateRange) {
  return { from: range.from, to: range.to };
}

function countBy<T>(items: T[], key: (item: T) => string) {
  const counts: Record<string, number> = {};
  for (const item of items) {
    counts[key(item)] = (counts[key(item)] ?? 0) + 1;
  }
  return counts;
}

function sum(amounts: number[]): number {
  return amounts.reduce((total, amount) => total + amount, 0);
}
