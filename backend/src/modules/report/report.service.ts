import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Paginated, paginate } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import {
  DataSource,
  EntityManager,
  QueryFailedError,
  Repository,
} from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { AuditLogService } from '../audit-log/audit-log.service';
import {
  AuditAction,
  AuditTargetType,
} from '../audit-log/enums/audit-log.enums';
import { ConsultationEvent } from '../consultation/entities/consultation-event.entity';
import {
  Consultation,
  paidAmountOf,
} from '../consultation/entities/consultation.entity';
import {
  ConsultationEventType,
  ConsultationStatus,
  SettlementStatus,
} from '../consultation/enums/consultation.enums';
import { NotificationData } from '../notification/entities/notification.entity';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { WalletService } from '../wallet/wallet.service';
import { InvoiceService } from '../invoice/invoice.service';
import {
  CreateReportDto,
  QueryAdminReportsDto,
  ReportStatusFilter,
  ResolveReportDto,
} from './dto/report.dto';
import { Report } from './entities/report.entity';
import {
  OPEN_REPORT_STATUSES,
  ReportCategory,
  ReportStatus,
} from './enums/report.enums';
import {
  AdminReport,
  ConsultationReport,
  toAdminReport,
  toConsultationReport,
} from './report.mapper';
import { canDispute, canReport } from './report.rules';

// Reports about a lawyer and disputes of a consultation
// (phase2-data-model.md §3.2, §4, §6). Opening a dispute moves the
// consultation from completed to disputed — which is what stops the cron
// from settling the earning — and an admin's decision moves it back, after
// paying back what they decided (WalletService.refundDisputedConsultation)
// or leaving the earning to be settled as usual. Every change is a
// conditional UPDATE in one transaction with its money, event and
// notifications, like the consultation lifecycle.
@Injectable()
export class ReportService {
  private readonly logger = new Logger(ReportService.name);

  constructor(
    @InjectRepository(Report)
    private readonly reportRepository: Repository<Report>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly walletService: WalletService,
    private readonly invoiceService: InvoiceService,
    private readonly notificationService: NotificationService,
    private readonly auditLog: AuditLogService,
  ) {}

  // ── The client ─────────────────────────────────────────────────────────

  async create(
    clientId: number,
    slug: string,
    dto: CreateReportDto,
  ): Promise<ConsultationReport> {
    const report = await this.dataSource.transaction(async (manager) => {
      const consultation = await manager.findOne(Consultation, {
        where: { slug, userId: clientId },
        relations: { user: true, lawyerProfile: { user: true } },
        withDeleted: true,
      });
      if (!consultation) {
        throw new NotFoundException(t('consultation.notFound'));
      }
      const isDispute = dto.category === ReportCategory.DISPUTE_REFUND;
      const now = new Date();
      if (isDispute) {
        if (!canDispute(consultation, now)) {
          throw new ConflictException(t('report.cannotDispute'));
        }
        // The same condition, now in the UPDATE: the settle cron moves the
        // money only from `completed`, so one of the two wins.
        const moved = await this.moveConsultation(
          manager,
          consultation,
          ConsultationStatus.DISPUTED,
          clientId,
          {},
          { sql: '"settleAt" > :now', params: { now } },
        );
        if (!moved) {
          throw new ConflictException(t('report.cannotDispute'));
        }
      } else if (!canReport(consultation.status)) {
        throw new ConflictException(t('report.cannotReport'));
      }

      let created: Report;
      try {
        created = await manager.save(
          manager.create(Report, {
            reporterId: clientId,
            lawyerProfileId: consultation.lawyerProfileId,
            consultationId: consultation.id,
            category: dto.category,
            description: dto.description,
          }),
        );
      } catch (error) {
        // UQ_Reports_open_per_category / UQ_Reports_one_dispute.
        if (isUniqueViolation(error)) {
          throw new ConflictException(
            t(isDispute ? 'report.disputeExists' : 'report.alreadyOpen'),
          );
        }
        throw error;
      }

      const lawyer = consultation.lawyerProfile.user;
      const data: NotificationData = {
        reportId: created.id,
        consultationSlug: consultation.slug,
        serviceName: consultation.serviceName,
        name: consultation.user.name,
        lawyerName: lawyer.name,
      };
      if (isDispute) {
        await this.notificationService.create(
          lawyer.id,
          NotificationType.DISPUTE_OPENED,
          data,
          manager,
        );
      }
      await this.notificationService.notifyAdmins(
        isDispute
          ? NotificationType.DISPUTE_OPENED
          : NotificationType.REPORT_SUBMITTED,
        data,
        manager,
      );
      return created;
    });
    this.logger.log(
      `User id=${clientId} filed report id=${report.id} (${report.category})`,
    );
    return toConsultationReport(report);
  }

  // The client's own reports on a consultation, newest first.
  async findForReporter(
    consultationId: number,
    reporterId: number,
  ): Promise<ConsultationReport[]> {
    const reports = await this.reportRepository.find({
      where: { consultationId, reporterId },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    return reports.map(toConsultationReport);
  }

  // The lawyer is shown the dispute of their consultation (what the client
  // claims and how it ended), not the other reports about them.
  async findDispute(
    consultationId: number,
  ): Promise<ConsultationReport | null> {
    const dispute = await this.reportRepository.findOneBy({
      consultationId,
      category: ReportCategory.DISPUTE_REFUND,
    });
    return dispute ? toConsultationReport(dispute) : null;
  }

  // ── Admins ─────────────────────────────────────────────────────────────

  // Every report on a consultation, newest first, for its admin page. The
  // ids open each one in the reports queue.
  async findAllForConsultation(
    consultationId: number,
  ): Promise<ConsultationReport[]> {
    const reports = await this.reportRepository.find({
      where: { consultationId },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    return reports.map(toConsultationReport);
  }

  // Open ones oldest first (the queue), closed ones latest decision first.
  async findAllForAdmin(
    query: QueryAdminReportsDto,
  ): Promise<Paginated<AdminReport>> {
    const isOpen =
      (query.status ?? ReportStatusFilter.OPEN) === ReportStatusFilter.OPEN;
    const qb = this.adminQuery().where('report.status IN (:...statuses)', {
      statuses: isOpen
        ? OPEN_REPORT_STATUSES
        : [ReportStatus.RESOLVED, ReportStatus.DISMISSED],
    });
    if (query.category) {
      qb.andWhere('report.category = :category', { category: query.category });
    }
    const search = query.search?.trim();
    if (search) {
      qb.andWhere(
        `(unaccent(LOWER(reporter.name)) LIKE unaccent(LOWER(:search))
          OR LOWER(reporter.email) LIKE LOWER(:search)
          OR unaccent(LOWER(lawyerUser.name)) LIKE unaccent(LOWER(:search))
          OR LOWER(lawyerUser.email) LIKE LOWER(:search))`,
        { search: `%${search}%` },
      );
    }
    if (isOpen) {
      qb.orderBy('report.createdAt', 'ASC');
    } else {
      qb.orderBy('report.resolvedAt', 'DESC');
    }
    qb.addOrderBy('report.id', 'DESC');
    const { items, meta } = await paginate(qb, query);
    return { items: items.map(toAdminReport), meta };
  }

  async findOneForAdmin(reportId: number): Promise<AdminReport> {
    const report = await this.adminQuery()
      .where('report.id = :reportId', { reportId })
      .getOne();
    if (!report) {
      throw new NotFoundException(t('report.notFound'));
    }
    return toAdminReport(report);
  }

  // Tells the reporter's side nothing yet; it only takes the report off the
  // "new" pile so two admins don't both pick it up.
  async markReviewing(reportId: number): Promise<AdminReport> {
    const { affected } = await this.reportRepository.update(
      { id: reportId, status: ReportStatus.OPEN },
      { status: ReportStatus.REVIEWING },
    );
    if (!affected) {
      await this.findOneForAdmin(reportId);
      throw new ConflictException(t('report.notOpen'));
    }
    return this.findOneForAdmin(reportId);
  }

  async resolve(
    reportId: number,
    adminId: number,
    dto: ResolveReportDto,
  ): Promise<AdminReport> {
    await this.dataSource.transaction(async (manager) => {
      const report = await manager
        .getRepository(Report)
        .createQueryBuilder('report')
        .setLock('pessimistic_write')
        .where('report.id = :reportId', { reportId })
        .getOne();
      if (!report) {
        throw new NotFoundException(t('report.notFound'));
      }
      if (!OPEN_REPORT_STATUSES.includes(report.status)) {
        throw new ConflictException(t('report.notOpen'));
      }
      const consultation = await manager.findOneOrFail(Consultation, {
        where: { id: report.consultationId },
        relations: { user: true, lawyerProfile: { user: true } },
        withDeleted: true,
      });

      const isDispute = report.category === ReportCategory.DISPUTE_REFUND;
      const isRefund = isDispute && dto.outcome === ReportStatus.RESOLVED;
      if (!isRefund && dto.refundAmount !== undefined) {
        throw new BadRequestException(t('report.refundOnlyForDispute'));
      }
      if (isRefund) {
        await this.refundDispute(manager, consultation, dto, adminId);
      } else if (isDispute) {
        // Dismissed: back to completed, and the settle cron pays the
        // lawyer as soon as settleAt has passed.
        await this.moveConsultationOrThrow(
          manager,
          consultation,
          ConsultationStatus.COMPLETED,
          adminId,
        );
      }

      await manager.update(Report, report.id, {
        status: dto.outcome,
        adminNote: dto.adminNote,
        refundAmount: isRefund ? dto.refundAmount : null,
        resolvedById: adminId,
        resolvedAt: new Date(),
      });
      await this.notifyDecision(manager, report, consultation, dto, isRefund);
      // A dispute decides where money goes, so it is logged
      // (accountant-voucher.md § A3); other reports are not money.
      if (isDispute) {
        await this.auditLog.record(manager, {
          actor: adminId,
          action: isRefund
            ? AuditAction.REPORT_DISPUTE_REFUNDED
            : AuditAction.REPORT_DISPUTE_DISMISSED,
          targetType: AuditTargetType.REPORT,
          targetId: report.id,
          data: {
            consultationId: consultation.id,
            price: consultation.price,
            paidAmount: paidAmountOf(consultation),
            refundAmount: isRefund ? dto.refundAmount : 0,
            from: report.status,
            to: dto.outcome,
            note: dto.adminNote,
          },
        });
      }
    });
    this.logger.log(
      `Admin id=${adminId} closed report id=${reportId} as ${dto.outcome}${dto.refundAmount ? ` (refund ${dto.refundAmount})` : ''}`,
    );
    return this.findOneForAdmin(reportId);
  }

  // ── Helpers ────────────────────────────────────────────────────────────

  private async refundDispute(
    manager: EntityManager,
    consultation: Consultation,
    dto: ResolveReportDto,
    adminId: number,
  ): Promise<void> {
    const amount = dto.refundAmount;
    // At most what the client paid: a voucher's discount was never theirs
    // (accountant-voucher.md § B5).
    const paidAmount = paidAmountOf(consultation);
    if (amount === undefined || amount > paidAmount) {
      throw new BadRequestException(
        t('report.refundAmountRange', { max: paidAmount }),
      );
    }
    await this.moveConsultationOrThrow(
      manager,
      consultation,
      ConsultationStatus.COMPLETED,
      adminId,
      {
        settlementStatus:
          amount === paidAmount
            ? SettlementStatus.REFUNDED
            : SettlementStatus.PARTIALLY_REFUNDED,
      },
    );
    const split = await this.walletService.refundDisputedConsultation(manager, {
      consultationId: consultation.id,
      userId: consultation.userId,
      lawyerUserId: consultation.lawyerProfile.userId,
      amount,
      lawyerEarning: consultation.lawyerEarning,
      platformFee: consultation.platformFee,
      // The fund gets back its share of the discount; the voucher itself
      // stays used, the consultation having taken place.
      paidAmount,
      discountAmount: consultation.discountAmount,
    });
    // The client paid less in the end: cancel or replace their invoice.
    await this.invoiceService.applyDisputeRefund(
      manager,
      consultation.id,
      amount,
      split.toPromotion,
    );
  }

  private async notifyDecision(
    manager: EntityManager,
    report: Report,
    consultation: Consultation,
    dto: ResolveReportDto,
    isRefund: boolean,
  ): Promise<void> {
    const lawyer = consultation.lawyerProfile.user;
    const base: NotificationData = {
      consultationSlug: consultation.slug,
      serviceName: consultation.serviceName,
      lawyerName: lawyer.name,
    };
    if (report.category !== ReportCategory.DISPUTE_REFUND) {
      await this.notificationService.create(
        report.reporterId,
        NotificationType.REPORT_RESOLVED,
        base,
        manager,
      );
      return;
    }
    const type = isRefund
      ? NotificationType.DISPUTE_RESOLVED
      : NotificationType.DISPUTE_DISMISSED;
    const data = { ...base, amount: dto.refundAmount ?? null };
    for (const userId of [consultation.userId, lawyer.id]) {
      await this.notificationService.create(userId, type, data, manager);
    }
  }

  // From the status the consultation was loaded in, like
  // ConsultationLifecycleService.move; false when it moved on meanwhile.
  // Every move here starts from released money (a completed or disputed
  // consultation whose earning wasn't settled), so that's in the WHERE too.
  private async moveConsultation(
    manager: EntityManager,
    consultation: Consultation,
    to: ConsultationStatus,
    actorId: number,
    set: QueryDeepPartialEntity<Consultation> = {},
    extra?: { sql: string; params: Record<string, unknown> },
  ): Promise<boolean> {
    const query = manager
      .createQueryBuilder()
      .update(Consultation)
      .set({ ...set, status: to, statusChangedAt: () => 'now()' })
      .where('id = :id', { id: consultation.id })
      .andWhere('status = :from', { from: consultation.status })
      .andWhere('"settlementStatus" = :released', {
        released: SettlementStatus.RELEASED,
      });
    if (extra) query.andWhere(extra.sql, extra.params);
    const { affected } = await query.execute();
    if (!affected) return false;
    await manager.insert(ConsultationEvent, {
      consultationId: consultation.id,
      type: ConsultationEventType.STATUS_CHANGED,
      actorId,
      metadata: { from: consultation.status, to },
    });
    return true;
  }

  private async moveConsultationOrThrow(
    ...args: Parameters<ReportService['moveConsultation']>
  ): Promise<void> {
    if (!(await this.moveConsultation(...args))) {
      throw new ConflictException(t('consultation.statusChanged'));
    }
  }

  // withDeleted: reports outlive the accounts of either side.
  private adminQuery() {
    return this.reportRepository
      .createQueryBuilder('report')
      .withDeleted()
      .innerJoinAndSelect('report.reporter', 'reporter')
      .innerJoinAndSelect('report.consultation', 'consultation')
      .innerJoinAndSelect('report.lawyerProfile', 'lawyerProfile')
      .innerJoinAndSelect('lawyerProfile.user', 'lawyerUser');
  }
}

// Postgres' unique_violation.
function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { code?: string }).code === '23505'
  );
}
