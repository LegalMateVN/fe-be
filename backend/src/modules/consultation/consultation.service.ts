import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectRepository } from '@nestjs/typeorm';
import { Model } from 'mongoose';
import { Paginated, paginate } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import {
  EntityManager,
  In,
  LessThan,
  MoreThan,
  ObjectLiteral,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { ConsultationMessage } from '../consultation-messages/schemas/consultation-message.schema';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { LawyerService as LawyerOffering } from '../lawyer/entities/lawyer-service.entity';
import {
  AvailabilityStatus,
  VerificationStatus,
} from '../lawyer/enums/lawyer.enums';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { ConsultationReport } from '../report/report.mapper';
import { canDispute, canReport } from '../report/report.rules';
import { ReportService } from '../report/report.service';
import { ConsultationReview } from '../review/review.mapper';
import { canReview } from '../review/review.rules';
import { ReviewService } from '../review/review.service';
import { UserService } from '../user/user.service';
import {
  RebookLawyerState,
  RebookOffer,
  isRebookable,
  rebookOffer,
} from './consultation-booking.rules';
import {
  canAdminReadTranscript,
  canCancelForAbsence,
  noShowCancelFrom,
  roomOpenEndAfter,
} from './consultation-lifecycle.rules';
import {
  AdminConsultation,
  AdminConsultationEvent,
  AdminConsultationMessage,
  ClientConsultation,
  LawyerConsultation,
  MappingRules,
  toAdminConsultation,
  toAdminConsultationEvent,
  toAdminConsultationMessage,
  toClientConsultation,
  toLawyerConsultation,
} from './consultation.mapper';
import {
  AdminConsultationTab,
  ClientConsultationTab,
  LawyerConsultationTab,
  QueryAdminConsultationsDto,
  QueryClientConsultationsDto,
  QueryLawyerConsultationsDto,
} from './dto/query-consultation.dto';
import { ConsultationInvoice } from '../invoice/invoice.mapper';
import { InvoiceService } from '../invoice/invoice.service';
import { ConsultationEvent } from './entities/consultation-event.entity';
import { Consultation } from './entities/consultation.entity';
import {
  ConsultationMode,
  ConsultationEventType,
  ConsultationStatus,
  LIVE_CONSULTATION_STATUSES,
  PAST_CONSULTATION_STATUSES,
  SettlementStatus,
} from './enums/consultation.enums';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface TimeRange {
  startAt: Date;
  endAt: Date;
}

// A live scheduled consultation inside one of the lawyer's open windows:
// enough for the lawyer's schedule to show it and tell whether closing the
// window could take it back (windowWithdrawal).
export type ScheduledBooking = Pick<
  Consultation,
  'slug' | 'mode' | 'status' | 'startAt' | 'endAt' | 'respondBy'
>;

export type ClientConsultationDetail = ClientConsultation & {
  review: ConsultationReview | null;
  canReview: boolean;
  // Hiring this lawyer again once the consultation is over (isRebookable);
  // null while it is still live, or disputed.
  rebook: RebookOffer | null;
  // The client's own reports on it, and what they can still file.
  reports: ConsultationReport[];
  canReport: boolean;
  canDispute: boolean;
  // Until when it can be disputed (the earning's settleAt).
  disputeDeadline: Date | null;
  // Its VAT invoices, newest first: issued on completion, then cancelled or
  // replaced after a dispute refund.
  invoices: ConsultationInvoice[];
  // While it runs, whether the lawyer has turned up (a message, a call) and
  // from when the client may cancel if not (§4, "Vắng mặt"); null outside
  // it.
  attendance: ConsultationAttendance | null;
};
export interface ConsultationAttendance {
  lawyerPresent: boolean;
  cancelFrom: Date;
  canCancel: boolean;
}
export type LawyerConsultationDetail = LawyerConsultation & {
  review: ConsultationReview | null;
  dispute: ConsultationReport | null;
};
// Everything on record about it: the log oldest first, the review even
// when hidden, and every report with the id that opens it.
export type AdminConsultationDetail = AdminConsultation & {
  events: AdminConsultationEvent[];
  review: ConsultationReview | null;
  reports: ConsultationReport[];
  // Whether its messages may be read here (canAdminReadTranscript).
  transcriptAvailable: boolean;
};

// The SQL side of isAwaitingOutcome (consultation-lifecycle.rules.ts), for
// the admin's list here and the count on the finance screen. In progress
// always means held, which the condition says as well so the finance
// numbers stay about money.
export function whereAwaitingOutcome<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  now: Date,
): SelectQueryBuilder<T> {
  return qb
    .andWhere('consultation.status IN (:...awaitingStatuses)', {
      awaitingStatuses: [
        ConsultationStatus.IN_PROGRESS,
        ConsultationStatus.AWAITING_SUMMARY,
      ],
    })
    .andWhere('consultation.settlementStatus = :awaitingHeld', {
      awaitingHeld: SettlementStatus.HELD,
    })
    .andWhere('consultation.endAt < :awaitingNow', { awaitingNow: now });
}

// Which statuses each list tab shows, and in which order.
const CLIENT_TABS: Record<
  ClientConsultationTab,
  { statuses: ConsultationStatus[]; orderBy: string; order: 'ASC' | 'DESC' }
> = {
  [ClientConsultationTab.UPCOMING]: {
    statuses: [ConsultationStatus.REQUESTED, ConsultationStatus.CONFIRMED],
    orderBy: 'consultation.startAt',
    order: 'ASC',
  },
  [ClientConsultationTab.IN_PROGRESS]: {
    statuses: [ConsultationStatus.IN_PROGRESS],
    orderBy: 'consultation.startAt',
    order: 'ASC',
  },
  // The room closed and the outcome is still to come (§4, "Kết thúc"):
  // the longest-waiting first.
  [ClientConsultationTab.AWAITING_SUMMARY]: {
    statuses: [ConsultationStatus.AWAITING_SUMMARY],
    orderBy: 'consultation.endAt',
    order: 'ASC',
  },
  // What just ended (cancelled, completed, disputed...) first.
  [ClientConsultationTab.PAST]: {
    statuses: PAST_CONSULTATION_STATUSES,
    orderBy: 'consultation.statusChangedAt',
    order: 'DESC',
  },
};

const LAWYER_TABS: Record<
  LawyerConsultationTab,
  (typeof CLIENT_TABS)[ClientConsultationTab]
> = {
  // The one to answer first is the one expiring first.
  [LawyerConsultationTab.REQUESTS]: {
    statuses: [ConsultationStatus.REQUESTED],
    orderBy: 'consultation.respondBy',
    order: 'ASC',
  },
  // Accepted, not started yet; running ones have their own tab (they used to
  // sit here, listed as "upcoming").
  [LawyerConsultationTab.UPCOMING]: {
    statuses: [ConsultationStatus.CONFIRMED],
    orderBy: 'consultation.startAt',
    order: 'ASC',
  },
  [LawyerConsultationTab.IN_PROGRESS]:
    CLIENT_TABS[ClientConsultationTab.IN_PROGRESS],
  [LawyerConsultationTab.AWAITING_SUMMARY]:
    CLIENT_TABS[ClientConsultationTab.AWAITING_SUMMARY],
  [LawyerConsultationTab.PAST]: CLIENT_TABS[ClientConsultationTab.PAST],
};

// The read side: each party's consultations, and the booked time the
// public profile needs to show which hours are still open. Changes go
// through ConsultationBookingService and ConsultationLifecycleService.
@Injectable()
export class ConsultationService {
  constructor(
    @InjectRepository(Consultation)
    private readonly consultationRepository: Repository<Consultation>,
    @InjectRepository(ConsultationEvent)
    private readonly eventRepository: Repository<ConsultationEvent>,
    // The lawyer's packages, for the "book again" card of a finished
    // consultation (read through the entity, like the booking service).
    @InjectRepository(LawyerOffering)
    private readonly offeringRepository: Repository<LawyerOffering>,
    @InjectModel(ConsultationMessage.name)
    private readonly messageModel: Model<ConsultationMessage>,
    private readonly userService: UserService,
    private readonly platformSettingsService: PlatformSettingsService,
    private readonly reviewService: ReviewService,
    private readonly reportService: ReportService,
    private readonly invoiceService: InvoiceService,
  ) {}

  // ── The client ─────────────────────────────────────────────────────────

  async findForClient(
    clientId: number,
    query: QueryClientConsultationsDto,
  ): Promise<Paginated<ClientConsultation>> {
    const tab = CLIENT_TABS[query.tab ?? ClientConsultationTab.UPCOMING];
    const qb = this.clientQuery(clientId)
      .andWhere('consultation.status IN (:...statuses)', {
        statuses: tab.statuses,
      })
      .orderBy(tab.orderBy, tab.order)
      .addOrderBy('consultation.id', 'DESC');
    const [{ items, meta }, rules] = await Promise.all([
      paginate(qb, query),
      this.mappingRules(),
    ]);
    return {
      items: items.map((item) => this.toClient(item, rules)),
      meta,
    };
  }

  // With the client's review, and whether they can write one.
  async findOneForClient(
    clientId: number,
    slug: string,
  ): Promise<ClientConsultationDetail> {
    const consultation = await this.clientQuery(clientId)
      .andWhere('consultation.slug = :slug', { slug })
      .getOne();
    if (!consultation) {
      throw new NotFoundException(t('consultation.notFound'));
    }
    const [review, reports, rules, rebook, invoices, attendance] =
      await Promise.all([
        this.reviewService.findForConsultation(consultation.id),
        this.reportService.findForReporter(consultation.id, clientId),
        this.mappingRules(),
        this.rebookFor(consultation),
        this.invoiceService.findForConsultation(consultation.id),
        this.attendanceOf(consultation),
      ]);
    const disputable = canDispute(consultation, rules.now);
    return {
      ...this.toClient(consultation, rules),
      review,
      canReview: review === null && canReview(consultation.status),
      rebook,
      reports,
      canReport: canReport(consultation.status),
      canDispute: disputable,
      disputeDeadline: disputable ? consultation.settleAt : null,
      invoices,
      attendance,
    };
  }

  private async attendanceOf(
    consultation: Consultation,
  ): Promise<ConsultationAttendance | null> {
    if (consultation.status !== ConsultationStatus.IN_PROGRESS) return null;
    const [{ noShowCancelMinutes }, lawyerPresent] = await Promise.all([
      this.platformSettingsService.get(),
      this.eventRepository.exists({
        where: {
          consultationId: consultation.id,
          type: ConsultationEventType.LAWYER_JOINED,
        },
      }),
    ]);
    return {
      lawyerPresent,
      cancelFrom: noShowCancelFrom(consultation.startAt, noShowCancelMinutes),
      canCancel: canCancelForAbsence(
        consultation,
        lawyerPresent,
        new Date(),
        noShowCancelMinutes,
      ),
    };
  }

  // ── The lawyer ─────────────────────────────────────────────────────────

  async findForLawyer(
    lawyerUserId: number,
    query: QueryLawyerConsultationsDto,
  ): Promise<Paginated<LawyerConsultation>> {
    const tab = LAWYER_TABS[query.tab ?? LawyerConsultationTab.REQUESTS];
    const qb = this.lawyerQuery(lawyerUserId)
      .andWhere('consultation.status IN (:...statuses)', {
        statuses: tab.statuses,
      })
      .orderBy(tab.orderBy, tab.order)
      .addOrderBy('consultation.id', 'DESC');
    if (query.mode) {
      qb.andWhere('consultation.mode = :mode', { mode: query.mode });
    }
    const [{ items, meta }, rules] = await Promise.all([
      paginate(qb, query),
      this.mappingRules(),
    ]);
    return {
      items: items.map((item) => this.toLawyer(item, lawyerUserId, rules)),
      meta,
    };
  }

  // With the client's review, if any.
  async findOneForLawyer(
    lawyerUserId: number,
    slug: string,
  ): Promise<LawyerConsultationDetail> {
    const consultation = await this.lawyerQuery(lawyerUserId)
      .andWhere('consultation.slug = :slug', { slug })
      .getOne();
    if (!consultation) {
      throw new NotFoundException(t('consultation.notFound'));
    }
    const [review, dispute, rules] = await Promise.all([
      this.reviewService.findForConsultation(consultation.id),
      this.reportService.findDispute(consultation.id),
      this.mappingRules(),
    ]);
    return {
      ...this.toLawyer(consultation, lawyerUserId, rules),
      review,
      dispute,
    };
  }

  // ── Admins ─────────────────────────────────────────────────────────────

  // Every consultation, read-only (phase2-data-model.md §7, màn tài chính).
  // The overdue tab is the queue of consultations whose time is up with no
  // outcome, longest overdue first.
  async findAllForAdmin(
    query: QueryAdminConsultationsDto,
  ): Promise<Paginated<AdminConsultation>> {
    const now = new Date();
    const qb = this.adminQuery();
    if (query.tab === AdminConsultationTab.OVERDUE) {
      whereAwaitingOutcome(qb, now).orderBy('consultation.endAt', 'ASC');
    } else {
      qb.orderBy('consultation.createdAt', 'DESC');
    }
    qb.addOrderBy('consultation.id', 'DESC');

    if (query.status) {
      qb.andWhere('consultation.status = :status', { status: query.status });
    }
    if (query.settlementStatus) {
      qb.andWhere('consultation.settlementStatus = :settlementStatus', {
        settlementStatus: query.settlementStatus,
      });
    }
    if (query.mode) {
      qb.andWhere('consultation.mode = :mode', { mode: query.mode });
    }
    if (query.from) {
      qb.andWhere('consultation.startAt >= :from', { from: query.from });
    }
    if (query.to) {
      qb.andWhere('consultation.startAt < :to', { to: query.to });
    }
    const search = query.search?.trim();
    if (search && UUID_PATTERN.test(search)) {
      // A slug pasted from a URL or a notification.
      qb.andWhere('consultation.slug = :slug', { slug: search });
    } else if (search) {
      qb.andWhere(
        `(unaccent(LOWER(client.name)) LIKE unaccent(LOWER(:search))
          OR LOWER(client.email) LIKE LOWER(:search)
          OR unaccent(LOWER(lawyerUser.name)) LIKE unaccent(LOWER(:search))
          OR LOWER(lawyerUser.email) LIKE LOWER(:search))`,
        { search: `%${search}%` },
      );
    }

    const { items, meta } = await paginate(qb, query);
    return {
      items: items.map((item) => toAdminConsultation(item, now)),
      meta,
    };
  }

  async findOneForAdmin(slug: string): Promise<AdminConsultationDetail> {
    const consultation = await this.adminQuery()
      .where('consultation.slug = :slug', { slug })
      .getOne();
    if (!consultation) {
      throw new NotFoundException(t('consultation.notFound'));
    }
    const [events, review, reports] = await Promise.all([
      this.eventRepository.find({
        where: { consultationId: consultation.id },
        order: { createdAt: 'ASC', id: 'ASC' },
      }),
      this.reviewService.findForConsultation(consultation.id),
      this.reportService.findAllForConsultation(consultation.id),
    ]);
    const now = new Date();
    return {
      ...toAdminConsultation(consultation, now),
      events: events.map((event) =>
        toAdminConsultationEvent(event, consultation),
      ),
      review,
      reports,
      transcriptAvailable: canAdminReadTranscript(
        consultation,
        reports.length > 0,
        now,
      ),
    };
  }

  // The messages written during this consultation, oldest first — only
  // this one's, not the pair's whole thread, and only when they are the
  // evidence for a decision (canAdminReadTranscript, §7).
  async findTranscriptForAdmin(
    slug: string,
  ): Promise<AdminConsultationMessage[]> {
    const consultation = await this.adminQuery()
      .where('consultation.slug = :slug', { slug })
      .getOne();
    if (!consultation) {
      throw new NotFoundException(t('consultation.notFound'));
    }
    const reports = await this.reportService.findAllForConsultation(
      consultation.id,
    );
    if (!canAdminReadTranscript(consultation, reports.length > 0, new Date())) {
      throw new ForbiddenException(t('consultation.transcriptNotAvailable'));
    }
    const messages = await this.messageModel
      .find({ consultationId: consultation.id })
      .sort({ _id: 1 })
      .exec();
    return messages.map((message) =>
      toAdminConsultationMessage(message, consultation),
    );
  }

  // ── The public profile ─────────────────────────────────────────────────

  // Time held by the lawyer's live consultations overlapping [from, to).
  // Only the ranges — who booked and why stays private.
  async findBusyRanges(
    lawyerProfileId: number,
    from: Date,
    to: Date,
  ): Promise<TimeRange[]> {
    const rows = await this.consultationRepository.find({
      select: { startAt: true, endAt: true },
      where: {
        lawyerProfileId,
        status: In(LIVE_CONSULTATION_STATUSES),
        startAt: LessThan(to),
        endAt: MoreThan(from),
      },
      order: { startAt: 'ASC' },
    });
    return rows.map(({ startAt, endAt }) => ({ startAt, endAt }));
  }

  // The lawyers in a consultation right now, i.e. shown as busy (§4,
  // "Trạng thái sẵn sàng"). Busy is derived, never stored — see
  // LawyerPresenceService.
  async findLawyersInSession(lawyerProfileIds: number[]): Promise<Set<number>> {
    if (lawyerProfileIds.length === 0) return new Set();
    const rows = await this.consultationRepository.find({
      select: { lawyerProfileId: true },
      where: {
        lawyerProfileId: In(lawyerProfileIds),
        status: ConsultationStatus.IN_PROGRESS,
        endAt: MoreThan(await this.inSessionEndAfter()),
      },
    });
    return new Set(rows.map((row) => row.lawyerProfileId));
  }

  // In session means in a consultation whose room is still open: in
  // progress, and not past its end by more than roomGraceMinutes (§4,
  // "Kết thúc"). Past that the lawyer is free for the next client, even
  // with an outcome still to write. For `endAt > :value`.
  async inSessionEndAfter(now = new Date()): Promise<Date> {
    const { roomGraceMinutes } = await this.platformSettingsService.get();
    return roomOpenEndAfter(now, roomGraceMinutes);
  }

  // Live scheduled consultations overlapping [from, to) — the ones booked
  // inside the lawyer's open windows, which a window can't be removed
  // under without taking them back first. `manager` lets the caller read
  // inside its own transaction.
  async findScheduledBookings(
    lawyerProfileId: number,
    from: Date,
    to: Date,
    manager?: EntityManager,
  ): Promise<ScheduledBooking[]> {
    const repository =
      manager?.getRepository(Consultation) ?? this.consultationRepository;
    return repository.find({
      select: {
        slug: true,
        mode: true,
        status: true,
        startAt: true,
        endAt: true,
        respondBy: true,
      },
      where: {
        lawyerProfileId,
        mode: ConsultationMode.SCHEDULED,
        status: In(LIVE_CONSULTATION_STATUSES),
        startAt: LessThan(to),
        endAt: MoreThan(from),
      },
      order: { startAt: 'ASC' },
    });
  }

  // ── Helpers ────────────────────────────────────────────────────────────

  // A consultation is a record both sides keep, so a deleted account's
  // consultations stay visible to the other one (phase2-data-model.md §7).
  // That is what withDeleted() is for here, and it has to come before the
  // joins: Users.deletedAt is a @DeleteDateColumn, so after them TypeORM
  // has already added "deletedAt IS NULL" to the join condition and the
  // row disappears the moment the other account goes. Same ordering rule
  // as the admin ledger query (§6).
  private clientQuery(clientId: number): SelectQueryBuilder<Consultation> {
    // The conversation join is for the chat room's link; it is null on a
    // booking made before step 6.
    return this.consultationRepository
      .createQueryBuilder('consultation')
      .withDeleted()
      .innerJoinAndSelect('consultation.lawyerProfile', 'lawyerProfile')
      .innerJoinAndSelect('lawyerProfile.user', 'lawyerUser')
      .leftJoinAndSelect('consultation.conversation', 'conversation')
      .leftJoinAndSelect('consultation.userVoucher', 'userVoucher')
      .leftJoinAndSelect('userVoucher.campaign', 'voucherCampaign')
      .where('consultation.userId = :clientId', { clientId });
  }

  private lawyerQuery(lawyerUserId: number): SelectQueryBuilder<Consultation> {
    return this.consultationRepository
      .createQueryBuilder('consultation')
      .withDeleted()
      .innerJoin('consultation.lawyerProfile', 'lawyerProfile')
      .innerJoinAndSelect('consultation.user', 'client')
      .leftJoinAndSelect('consultation.conversation', 'conversation')
      .leftJoinAndSelect('consultation.feePromotion', 'feePromotion')
      .where('lawyerProfile.userId = :lawyerUserId', { lawyerUserId });
  }

  // Both sides, deleted or not: the admin needs the consultations of a
  // deleted account most of all (a forced deletion, a dispute).
  private adminQuery(): SelectQueryBuilder<Consultation> {
    return this.consultationRepository
      .createQueryBuilder('consultation')
      .withDeleted()
      .innerJoinAndSelect('consultation.user', 'client')
      .innerJoinAndSelect('consultation.lawyerProfile', 'lawyerProfile')
      .innerJoinAndSelect('lawyerProfile.user', 'lawyerUser')
      .leftJoinAndSelect('consultation.userVoucher', 'userVoucher')
      .leftJoinAndSelect('userVoucher.campaign', 'voucherCampaign')
      .leftJoinAndSelect('consultation.feePromotion', 'feePromotion');
  }

  private async mappingRules(): Promise<MappingRules> {
    const { cancelCutoffMinutes } = await this.platformSettingsService.get();
    return { now: new Date(), cancelCutoffMinutes };
  }

  // What the "book again" card needs: null while the consultation can still
  // be continued in its own room, otherwise whether this lawyer can be
  // hired again and on which package. Only a hint for the booking panel —
  // POST /consultations checks everything again when the client books.
  private async rebookFor(
    consultation: Consultation,
  ): Promise<RebookOffer | null> {
    if (!isRebookable(consultation.status)) return null;
    const lawyer = consultation.lawyerProfile;
    const [offerings, busy] = await Promise.all([
      this.offeringRepository.find({
        where: { lawyerProfileId: lawyer.id, isActive: true },
        select: { id: true, allowInstant: true },
      }),
      // `busy` is derived, never stored (LawyerPresenceService): a lawyer in
      // a consultation cannot take an instant request, whatever their
      // status says.
      this.consultationRepository.existsBy({
        lawyerProfileId: lawyer.id,
        status: ConsultationStatus.IN_PROGRESS,
        endAt: MoreThan(await this.inSessionEndAfter()),
      }),
    ]);
    const state: RebookLawyerState = {
      isApproved: lawyer.verificationStatus === VerificationStatus.APPROVED,
      isAcceptingRequests: lawyer.isAcceptingRequests,
      isAccountOpen: this.isAccountOpen(lawyer),
      activeServices: offerings.map((offering) => ({
        id: offering.id,
        allowsInstant: offering.allowInstant,
      })),
      isAvailableNow:
        !busy && lawyer.availabilityStatus === AvailabilityStatus.AVAILABLE_NOW,
    };
    return rebookOffer(
      { serviceId: consultation.serviceId, mode: consultation.mode },
      state,
    );
  }

  // The client's query reads with `withDeleted`, so a lawyer whose account
  // is gone still joins — the detail page keeps working — and has to be
  // ruled out here by hand.
  private isAccountOpen(lawyer: LawyerProfile): boolean {
    return lawyer.user.isActive && lawyer.user.deletedAt === null;
  }

  private toClient(
    consultation: Consultation,
    rules: MappingRules,
  ): ClientConsultation {
    const lawyer = consultation.lawyerProfile;
    this.userService.withAvatarUrl(lawyer.user);
    return toClientConsultation(consultation, lawyer, rules);
  }

  private toLawyer(
    consultation: Consultation,
    lawyerUserId: number,
    rules: MappingRules,
  ): LawyerConsultation {
    this.userService.withAvatarUrl(consultation.user);
    return toLawyerConsultation(
      consultation,
      consultation.user,
      lawyerUserId,
      rules,
    );
  }
}
