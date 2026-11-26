import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { t } from 'src/i18n/messages';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { whereAwaitingOutcome } from '../consultation/consultation.service';
import { Consultation } from '../consultation/entities/consultation.entity';
import {
  ConsultationStatus,
  SettlementStatus,
} from '../consultation/enums/consultation.enums';
import { EarningsService } from '../earnings/earnings.service';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { LawyerDirectoryService } from '../lawyer/lawyer-directory.service';
import { Report } from '../report/entities/report.entity';
import {
  OPEN_REPORT_STATUSES,
  ReportCategory,
} from '../report/enums/report.enums';
import { Review } from '../review/entities/review.entity';
import { maskReviewerName } from '../review/review.mapper';
import { ReviewService } from '../review/review.service';
import { WalletService } from '../wallet/wallet.service';
import { WithdrawalRequest } from '../withdrawal/entities/withdrawal-request.entity';
import {
  DateRange,
  excerpt,
  freeRanges,
  nameMatches,
  resolveRange,
  vietnamDate,
  vietnamDateTime,
} from './assistant-data.rules';
import {
  ClientsQueryDto,
  EarningsQueryDto,
  ScheduleQueryDto,
} from './dto/assistant-data.dto';

// How much of someone else's text reaches the model (§4: it is data, and a
// case is recognised from its first lines).
const PROBLEM_CHARS = 300;
const HISTORY_CHARS = 600;
const REVIEW_CHARS = 300;

// Most consultations one answer reads, so a busy year can't blow up the
// prompt; the answer says the list was cut.
const MAX_ROWS = 500;
const RECENT_REVIEWS = 10;
const RECENT_WITHDRAWALS = 10;
const HISTORY_PER_CLIENT = 10;
const MAX_MATCHED_CLIENTS = 3;

// The money of a consultation that ran, net or not of a later dispute: the
// "completed" states of the earnings page.
const EARNED = [
  SettlementStatus.RELEASED,
  SettlementStatus.SETTLED,
  SettlementStatus.PARTIALLY_REFUNDED,
];

// Pages of the lawyer portal the answer links to ("Xem chi tiết"). The app
// maps the same paths to its own screens.
const consultationLink = (slug: string) => `/lawyer/consultations/${slug}`;

// What the AI assistant reads for a lawyer about their own practice
// (staff-ai-assistant.md §5). Read-only, and always scoped to the lawyer
// the data token was signed for: no method takes another account's id.
@Injectable()
export class LawyerAssistantDataService {
  constructor(
    @InjectRepository(Consultation)
    private readonly consultationRepository: Repository<Consultation>,
    @InjectRepository(LawyerProfile)
    private readonly profileRepository: Repository<LawyerProfile>,
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,
    @InjectRepository(Report)
    private readonly reportRepository: Repository<Report>,
    @InjectRepository(WithdrawalRequest)
    private readonly withdrawalRepository: Repository<WithdrawalRequest>,
    private readonly earningsService: EarningsService,
    private readonly walletService: WalletService,
    private readonly reviewService: ReviewService,
    private readonly lawyerDirectoryService: LawyerDirectoryService,
  ) {}

  // Consultations starting inside the range, earliest first, with how many
  // there are per status.
  async schedule(lawyerUserId: number, query: ScheduleQueryDto, now: Date) {
    const range = resolveRange(query.from, query.to, now);
    const qb = this.inRange(this.lawyerQuery(lawyerUserId), range);
    if (query.status) {
      qb.andWhere('consultation.status = :status', { status: query.status });
    }
    const rows = await qb
      .orderBy('consultation.startAt', 'ASC')
      .addOrderBy('consultation.id', 'ASC')
      .take(MAX_ROWS)
      .getMany();

    return {
      range: rangeOut(range),
      total: rows.length,
      countByStatus: countBy(rows, (row) => row.status),
      items: rows.slice(0, query.limit).map((row) => ({
        startAt: vietnamDateTime(row.startAt),
        endAt: vietnamDateTime(row.endAt),
        status: row.status,
        mode: row.mode,
        channel: row.channel,
        client: row.user.name,
        service: row.serviceName,
        price: row.price,
        lawyerEarning: row.lawyerEarning,
        problem: excerpt(row.problemDescription, PROBLEM_CHARS),
        link: consultationLink(row.slug),
      })),
      truncated: rows.length > query.limit,
    };
  }

  // Who is asking, for the AI's lawyer search: it leaves the lawyer out of
  // "who is good at X" and talks to them as a colleague, not a client.
  async me(lawyerUserId: number) {
    const profile = await this.profileRepository.findOne({
      where: { userId: lawyerUserId },
      relations: { user: true },
    });
    if (!profile) {
      throw new NotFoundException(t('lawyer.profileNotFound'));
    }
    return { name: profile.user.name, slug: profile.slug };
  }

  // What is waiting on the lawyer now: requests to answer (soonest
  // deadline first), finished consultations without an outcome, and
  // disputes on them. Other reports about the lawyer are the admin's (the
  // lawyer is never shown them), so they are left out.
  async pending(lawyerUserId: number, now: Date) {
    const [requests, awaitingOutcome, disputes] = await Promise.all([
      this.lawyerQuery(lawyerUserId)
        .andWhere('consultation.status = :requested', {
          requested: ConsultationStatus.REQUESTED,
        })
        .orderBy('consultation.respondBy', 'ASC')
        .take(MAX_ROWS)
        .getMany(),
      whereAwaitingOutcome(this.lawyerQuery(lawyerUserId), now)
        .orderBy('consultation.endAt', 'ASC')
        .take(MAX_ROWS)
        .getMany(),
      this.reportRepository
        .createQueryBuilder('report')
        .innerJoinAndSelect('report.consultation', 'consultation')
        .innerJoin('report.lawyerProfile', 'lawyerProfile')
        .where('lawyerProfile.userId = :lawyerUserId', { lawyerUserId })
        .andWhere('report.category = :dispute', {
          dispute: ReportCategory.DISPUTE_REFUND,
        })
        .andWhere('report.status IN (:...open)', { open: OPEN_REPORT_STATUSES })
        .orderBy('report.createdAt', 'ASC')
        .getMany(),
    ]);

    return {
      requests: requests.map((row) => ({
        client: row.user.name,
        mode: row.mode,
        startAt: vietnamDateTime(row.startAt),
        respondBy: vietnamDateTime(row.respondBy),
        service: row.serviceName,
        problem: excerpt(row.problemDescription, PROBLEM_CHARS),
        link: consultationLink(row.slug),
      })),
      awaitingOutcome: awaitingOutcome.map((row) => ({
        client: row.user.name,
        endedAt: vietnamDateTime(row.endAt),
        service: row.serviceName,
        link: consultationLink(row.slug),
      })),
      disputes: disputes.map((report) => ({
        openedAt: vietnamDateTime(report.createdAt),
        status: report.status,
        reason: excerpt(report.description, PROBLEM_CHARS),
        link: consultationLink(report.consultation.slug),
      })),
    };
  }

  // The earnings page's summary plus the same ledger sums per period.
  async earnings(lawyerUserId: number, query: EarningsQueryDto, now: Date) {
    const range = resolveRange(query.from, query.to, now);
    const [summary, periods] = await Promise.all([
      this.earningsService.getSummary(lawyerUserId),
      this.earningsService.getPeriodTotals(
        lawyerUserId,
        range.start,
        range.end,
        query.groupBy,
      ),
    ]);
    const sum = (pick: (row: (typeof periods)[number]) => number) =>
      periods.reduce((total, row) => total + pick(row), 0);

    return {
      range: rangeOut(range),
      groupBy: query.groupBy,
      // Now, whatever the range.
      balance: {
        available: summary.available,
        pending: summary.pending,
        nextSettleAt: summary.nextSettleAt
          ? vietnamDateTime(summary.nextSettleAt)
          : null,
        upcomingEarning: summary.upcomingEarning,
        upcomingCount: summary.upcomingCount,
        totalEarnedAllTime: summary.totalEarned,
        totalFeeAllTime: summary.totalFee,
      },
      // Inside the range: released to the lawyer, net of dispute refunds.
      inRange: {
        earned: sum((row) => row.earned),
        fee: sum((row) => row.fee),
        releasedCount: sum((row) => row.releasedCount),
      },
      periods,
      link: '/lawyer/earnings',
    };
  }

  // The clients of consultations starting inside the range, most recent
  // first or most consultations first, with how often each came back.
  async clients(lawyerUserId: number, query: ClientsQueryDto, now: Date) {
    const range = resolveRange(query.from, query.to, now);
    const rows = await this.inRange(this.lawyerQuery(lawyerUserId), range)
      .orderBy('consultation.startAt', 'DESC')
      .take(MAX_ROWS)
      .getMany();
    const reviews = await this.reviewsOf(rows.map((row) => row.id));

    const byClient = new Map<number, Consultation[]>();
    for (const row of rows) {
      const list = byClient.get(row.userId) ?? [];
      list.push(row);
      byClient.set(row.userId, list);
    }
    const clients = [...byClient.values()].map((list) => {
      const latest = list[0];
      const completed = list.filter(
        (row) => row.status === ConsultationStatus.COMPLETED,
      );
      const rated = list.find((row) => reviews.has(row.id));
      return {
        client: latest.user.name,
        consultations: list.length,
        completed: completed.length,
        paidForCompleted: completed.reduce(
          (total, row) => total + row.price,
          0,
        ),
        lastStartAt: vietnamDateTime(latest.startAt),
        lastStatus: latest.status,
        lastRating: rated ? reviews.get(rated.id)!.rating : null,
        link: consultationLink(latest.slug),
      };
    });

    if (query.sort === 'consultations') {
      // Stable: equal counts keep the most recent first.
      clients.sort((a, b) => b.consultations - a.consultations);
    }

    return {
      range: rangeOut(range),
      sort: query.sort,
      totalClients: clients.length,
      items: clients.slice(0, query.limit),
      truncated: clients.length > query.limit,
    };
  }

  // Every consultation between this lawyer and the clients whose name
  // matches, newest first, with its outcome and review — what the lawyer's
  // own consultation pages already show them. Several clients can share a
  // name; up to MAX_MATCHED_CLIENTS are returned and the answer asks which.
  async clientHistory(lawyerUserId: number, name: string) {
    const clients = await this.lawyerQuery(lawyerUserId)
      .select('client.id', 'id')
      .addSelect('client.name', 'name')
      .distinct(true)
      .getRawMany<{ id: number; name: string }>();
    const matched = clients
      .filter((client) => nameMatches(client.name, name))
      .map((client) => client.id);
    if (matched.length === 0) {
      return { matchedClients: 0, clients: [] };
    }

    const rows = await this.lawyerQuery(lawyerUserId)
      .andWhere('consultation.userId IN (:...matched)', {
        matched: matched.slice(0, MAX_MATCHED_CLIENTS),
      })
      .orderBy('consultation.startAt', 'DESC')
      .getMany();
    const reviews = await this.reviewsOf(rows.map((row) => row.id));

    const byClient = new Map<number, Consultation[]>();
    for (const row of rows) {
      const list = byClient.get(row.userId) ?? [];
      list.push(row);
      byClient.set(row.userId, list);
    }
    return {
      matchedClients: matched.length,
      clients: [...byClient.values()].map((list) => ({
        client: list[0].user.name,
        consultations: list.length,
        items: list.slice(0, HISTORY_PER_CLIENT).map((row) => {
          const review = reviews.get(row.id);
          return {
            startAt: vietnamDateTime(row.startAt),
            status: row.status,
            service: row.serviceName,
            problem: excerpt(row.problemDescription, HISTORY_CHARS),
            outcome: row.summarySubmittedAt
              ? {
                  summary: excerpt(row.summary, HISTORY_CHARS),
                  legalBasis: excerpt(row.legalBasis, HISTORY_CHARS),
                  recommendations: excerpt(row.recommendations, HISTORY_CHARS),
                }
              : null,
            review: review
              ? {
                  rating: review.rating,
                  comment: excerpt(review.comment, REVIEW_CHARS),
                }
              : null,
            link: consultationLink(row.slug),
          };
        }),
      })),
    };
  }

  // The lawyer's visible reviews: the profile's overall score, and those
  // written inside the range. Named like the public profile does (masked,
  // none when anonymous) — this list isn't tied to one consultation.
  //
  // With the lawyer's record (phase2-data-model.md §4, "Vắng mặt"): the
  // all-time counts kept on the profile, as the admin sees them, and the
  // no-shows of consultations starting inside the range — a no-show being
  // the only cancellation with nobody as the canceller.
  async reviews(
    lawyerUserId: number,
    from: string | undefined,
    to: string | undefined,
    now: Date,
  ) {
    const range = resolveRange(from, to, now);
    const profile = await this.profileOf(lawyerUserId);
    const [breakdown, inRange, noShowsInRange] = await Promise.all([
      this.reviewService.getRatingBreakdown(profile.id),
      this.reviewRepository
        .createQueryBuilder('review')
        .withDeleted()
        .innerJoinAndSelect('review.user', 'reviewer')
        .innerJoinAndSelect('review.consultation', 'consultation')
        .where('review.lawyerProfileId = :profileId', { profileId: profile.id })
        .andWhere('review.isHidden = false')
        .andWhere('review.createdAt >= :start', { start: range.start })
        .andWhere('review.createdAt < :end', { end: range.end })
        .orderBy('review.createdAt', 'DESC')
        .getMany(),
      this.consultationRepository
        .createQueryBuilder('consultation')
        .where('consultation.lawyerProfileId = :profileId', {
          profileId: profile.id,
        })
        .andWhere('consultation.status = :cancelled', {
          cancelled: ConsultationStatus.CANCELLED,
        })
        .andWhere('consultation.cancelledById IS NULL')
        .andWhere('consultation.startAt >= :start', { start: range.start })
        .andWhere('consultation.startAt < :end', { end: range.end })
        .getCount(),
    ]);
    const average = inRange.length
      ? inRange.reduce((total, review) => total + review.rating, 0) /
        inRange.length
      : null;

    return {
      range: rangeOut(range),
      overall: {
        avgRating: profile.avgRating,
        reviewCount: profile.reviewCount,
        breakdown,
      },
      inRange: {
        count: inRange.length,
        avgRating: average === null ? null : Math.round(average * 100) / 100,
      },
      record: {
        allTime: {
          completed: profile.completedCount,
          // Accepted bookings the lawyer cancelled.
          cancelled: profile.cancelCount,
          noShows: profile.noShowCount,
        },
        noShowsInRange,
      },
      recent: inRange.slice(0, RECENT_REVIEWS).map((review) => ({
        rating: review.rating,
        comment: excerpt(review.comment, REVIEW_CHARS),
        reviewer:
          review.isAnonymous || review.user.deletedAt
            ? null
            : maskReviewerName(review.user.name),
        service: review.consultation.serviceName,
        createdAt: vietnamDate(review.createdAt),
      })),
      // The portal's preview of the public page: a lawyer who opens
      // /lawyers/:slug is sent back to their own area (lib/portal.ts).
      link: '/lawyer/preview',
    };
  }

  // Per package (by the name it was booked under), how the consultations
  // starting inside the range went. `earning` is what those consultations
  // were worth to the lawyer once they ran, before any dispute refund; the
  // ledger figure is get_my_earnings.
  async services(
    lawyerUserId: number,
    from: string | undefined,
    to: string | undefined,
    now: Date,
  ) {
    const range = resolveRange(from, to, now);
    const rows = await this.inRange(this.lawyerQuery(lawyerUserId), range)
      .take(MAX_ROWS)
      .getMany();

    const byService = new Map<string, Consultation[]>();
    for (const row of rows) {
      const list = byService.get(row.serviceName) ?? [];
      list.push(row);
      byService.set(row.serviceName, list);
    }
    const services = [...byService.entries()]
      .map(([service, list]) => ({
        service,
        booked: list.length,
        countByStatus: countBy(list, (row) => row.status),
        earning: list
          .filter((row) => EARNED.includes(row.settlementStatus))
          .reduce((total, row) => total + row.lawyerEarning, 0),
      }))
      .sort((a, b) => b.booked - a.booked);

    return { range: rangeOut(range), services, link: '/lawyer/services' };
  }

  // The wallet now and the latest withdrawals, with the bank account cut to
  // its last digits.
  async wallet(lawyerUserId: number) {
    const [summary, withdrawals] = await Promise.all([
      this.walletService.getSummary(lawyerUserId),
      this.withdrawalRepository.find({
        where: { userId: lawyerUserId },
        order: { createdAt: 'DESC' },
        take: RECENT_WITHDRAWALS,
      }),
    ]);
    return {
      available: summary.balance,
      pending: summary.pendingBalance,
      withdrawals: withdrawals.map((row) => ({
        amount: row.amount,
        fee: row.feeAmount,
        status: row.status,
        bank: `${row.bankSnapshot.bankName} ••${row.bankSnapshot.accountNumber.slice(-4)}`,
        requestedAt: vietnamDateTime(row.createdAt),
        processedAt: row.processedAt ? vietnamDateTime(row.processedAt) : null,
        note: excerpt(row.adminNote ?? row.payoutError, PROBLEM_CHARS),
      })),
      link: '/lawyer/wallet',
    };
  }

  // Open time not yet booked over the next `days` days, per Vietnam day.
  async freeSlots(lawyerUserId: number, days: number, now: Date) {
    const availability =
      await this.lawyerDirectoryService.findOwnAvailability(lawyerUserId);
    const to = new Date(
      Math.min(availability.to.getTime(), now.getTime() + days * 86_400_000),
    );
    const free = freeRanges(availability.windows, availability.busy, now, to);

    const byDay = new Map<string, string[]>();
    for (const range of free) {
      const day = vietnamDate(range.startAt);
      const list = byDay.get(day) ?? [];
      list.push(
        `${vietnamDateTime(range.startAt).slice(11)}–${vietnamDateTime(range.endAt).slice(11)}`,
      );
      byDay.set(day, list);
    }
    return {
      until: vietnamDateTime(to),
      slotStepMinutes: availability.rules.slotStepMinutes,
      days: [...byDay.entries()].map(([day, ranges]) => ({ day, ranges })),
      link: '/lawyer/schedule',
    };
  }

  // ── Helpers ────────────────────────────────────────────────────────────

  // Like ConsultationService.lawyerQuery: withDeleted before the client
  // join, so a deleted client's consultations still count (§7).
  private lawyerQuery(lawyerUserId: number): SelectQueryBuilder<Consultation> {
    return this.consultationRepository
      .createQueryBuilder('consultation')
      .withDeleted()
      .innerJoin('consultation.lawyerProfile', 'lawyerProfile')
      .innerJoinAndSelect('consultation.user', 'client')
      .where('lawyerProfile.userId = :lawyerUserId', { lawyerUserId });
  }

  private inRange(
    qb: SelectQueryBuilder<Consultation>,
    range: DateRange,
  ): SelectQueryBuilder<Consultation> {
    return qb
      .andWhere('consultation.startAt >= :rangeStart', {
        rangeStart: range.start,
      })
      .andWhere('consultation.startAt < :rangeEnd', { rangeEnd: range.end });
  }

  private async reviewsOf(consultationIds: number[]) {
    if (consultationIds.length === 0) return new Map<number, Review>();
    const reviews = await this.reviewRepository
      .createQueryBuilder('review')
      .where('review.consultationId IN (:...ids)', { ids: consultationIds })
      .getMany();
    return new Map(reviews.map((review) => [review.consultationId, review]));
  }

  private async profileOf(lawyerUserId: number): Promise<LawyerProfile> {
    const profile = await this.profileRepository.findOneBy({
      userId: lawyerUserId,
    });
    if (!profile) {
      throw new NotFoundException(t('lawyer.profileNotFound'));
    }
    return profile;
  }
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
