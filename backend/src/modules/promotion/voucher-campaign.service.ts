import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Paginated, paginate } from 'src/common/pagination';
import { MessageKey, t } from 'src/i18n/messages';
import { DataSource, EntityManager, In, Not, Repository } from 'typeorm';
import { AuditLogService, SYSTEM_ACTOR } from '../audit-log/audit-log.service';
import {
  AuditAction,
  AuditTargetType,
} from '../audit-log/enums/audit-log.enums';
import { User } from '../user/entities/user.entity';
import { formatVnd } from '../invoice/invoice-format';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import {
  VoucherCampaignDto,
  VoucherCampaignQueryDto,
} from './dto/promotion.dto';
import { VoucherCampaign } from './entities/voucher-campaign.entity';
import {
  VoucherAppliesTo,
  VoucherCampaignStatus,
  VoucherDiscountType,
} from './enums/promotion.enums';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { PromotionFundService } from './promotion-fund.service';
import {
  toVoucherCampaignResponse,
  VoucherCampaignResponse,
} from './promotion.mapper';
import {
  CampaignViolation,
  findCampaignViolation,
  normalizeVoucherCode,
} from './voucher.rules';

const { DRAFT, PENDING_APPROVAL, ACTIVE, REJECTED, ENDED } =
  VoucherCampaignStatus;

// Voucher campaigns (accountant-voucher.md § B3, B4 steps 1–2): the admin
// writes one and submits it; the accountant approves its budget against
// money the promotion fund really holds (§ B2 layer 1), or refuses it with
// a reason, and may end it early. The accountant never edits one: to change
// it, refuse it, the admin edits and submits again.
//
// Every status change is an UPDATE … WHERE status = <the one expected>
// under a row lock, so two people acting at once can't both win.
//
// consumeBudget / releaseBudget are for V3 (hiring with a voucher), called
// inside the consultation's own transaction.
@Injectable()
export class VoucherCampaignService {
  private readonly logger = new Logger(VoucherCampaignService.name);
  private isEnding = false;

  constructor(
    @InjectRepository(VoucherCampaign)
    private readonly campaigns: Repository<VoucherCampaign>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly fund: PromotionFundService,
    private readonly notificationService: NotificationService,
    private readonly auditLog: AuditLogService,
    private readonly platformSettings: PlatformSettingsService,
  ) {}

  async findAll(
    query: VoucherCampaignQueryDto,
  ): Promise<Paginated<VoucherCampaignResponse>> {
    // No join here: TypeORM can't paginate a joined query ordered by an
    // expression, so the names are read in a second query.
    const qb = this.campaigns
      .createQueryBuilder('campaign')
      .addSelect(
        `CASE campaign.status WHEN 'pending_approval' THEN 0 WHEN 'active' THEN 1 WHEN 'draft' THEN 2 WHEN 'rejected' THEN 3 ELSE 4 END`,
        'status_rank',
      )
      // Waiting for the accountant first, then running, then the rest.
      .orderBy('status_rank', 'ASC')
      .addOrderBy('campaign.createdAt', 'DESC')
      .addOrderBy('campaign.id', 'DESC');
    if (query.status) {
      qb.where('campaign.status = :status', { status: query.status });
    }
    const { items, meta } = await paginate(qb, query);
    const ids = [
      ...new Set(
        items.flatMap((item) =>
          item.approvedById
            ? [item.createdById, item.approvedById]
            : [item.createdById],
        ),
      ),
    ];
    const people = new Map(
      (ids.length
        ? await this.dataSource.manager.find(User, {
            where: { id: In(ids) },
            select: ['id', 'name'],
            withDeleted: true,
          })
        : []
      ).map((user) => [user.id, user]),
    );
    for (const item of items) {
      item.createdBy = people.get(item.createdById)!;
      item.approvedBy = item.approvedById
        ? (people.get(item.approvedById) ?? null)
        : null;
    }
    return { items: items.map(toVoucherCampaignResponse), meta };
  }

  async findOne(id: number): Promise<VoucherCampaignResponse> {
    return toVoucherCampaignResponse(await this.findOrThrow(id));
  }

  // ── The admin ──────────────────────────────────────────────────────────

  async create(
    adminId: number,
    dto: VoucherCampaignDto,
  ): Promise<VoucherCampaignResponse> {
    const fields = await this.checkedFields(dto, null);
    const saved = await this.dataSource.transaction(async (manager) => {
      const campaign = await manager.save(
        manager.create(VoucherCampaign, { ...fields, createdById: adminId }),
      );
      await this.auditLog.record(manager, {
        actor: adminId,
        action: AuditAction.VOUCHER_CAMPAIGN_CREATED,
        targetType: AuditTargetType.VOUCHER_CAMPAIGN,
        targetId: campaign.id,
        data: campaignTerms(campaign),
      });
      return campaign;
    });
    this.logger.log(
      `Voucher campaign ${saved.id} drafted by user id=${adminId}`,
    );
    return this.findOne(saved.id);
  }

  // Only a draft or a refused one; editing a refused one makes it a draft
  // again (the reason stays until it is submitted).
  async update(
    id: number,
    dto: VoucherCampaignDto,
    adminId: number,
  ): Promise<VoucherCampaignResponse> {
    const fields = await this.checkedFields(dto, id);
    await this.dataSource.transaction(async (manager) => {
      const locked = await lockCampaign(manager, id);
      if (locked.status !== DRAFT && locked.status !== REJECTED) {
        throw new BadRequestException(t('voucher.notEditable'));
      }
      await manager.update(VoucherCampaign, id, { ...fields, status: DRAFT });
      await this.auditLog.record(manager, {
        actor: adminId,
        action: AuditAction.VOUCHER_CAMPAIGN_UPDATED,
        targetType: AuditTargetType.VOUCHER_CAMPAIGN,
        targetId: id,
        data: {
          from: locked.status,
          to: DRAFT,
          ...campaignTerms({ ...locked, ...fields }),
        },
      });
    });
    return this.findOne(id);
  }

  // To the accountant for approval.
  async submit(id: number, adminId: number): Promise<VoucherCampaignResponse> {
    await this.dataSource.transaction(async (manager) => {
      const locked = await lockCampaign(manager, id);
      if (locked.status !== DRAFT && locked.status !== REJECTED) {
        throw new BadRequestException(t('voucher.notSubmittable'));
      }
      if (locked.endsAt.getTime() <= Date.now()) {
        throw new BadRequestException(t('voucher.alreadyOver'));
      }
      await manager.update(VoucherCampaign, id, {
        status: PENDING_APPROVAL,
        rejectReason: null,
      });
      await this.auditLog.record(manager, {
        actor: adminId,
        action: AuditAction.VOUCHER_CAMPAIGN_SUBMITTED,
        targetType: AuditTargetType.VOUCHER_CAMPAIGN,
        targetId: id,
        data: {
          from: locked.status,
          to: PENDING_APPROVAL,
          budget: locked.budget,
        },
      });
      // The accountant acts on it, the admin follows.
      await this.notificationService.notifyFinanceStaff(
        NotificationType.VOUCHER_CAMPAIGN_SUBMITTED,
        { campaignId: id, name: locked.name, budget: locked.budget },
        manager,
      );
    });
    this.logger.log(`Voucher campaign ${id} submitted for approval`);
    return this.findOne(id);
  }

  // ── The accountant ─────────────────────────────────────────────────────

  // Only against money the fund holds and no other running campaign has
  // been promised (§ B2 layer 1), decided under the fund's lock.
  async approve(
    id: number,
    accountantId: number,
  ): Promise<VoucherCampaignResponse> {
    await this.dataSource.transaction(async (manager) => {
      const free = await this.fund.lockFreeAmount(manager);
      const locked = await lockCampaign(manager, id);
      if (locked.status !== PENDING_APPROVAL) {
        throw new BadRequestException(t('voucher.notPendingApproval'));
      }
      if (locked.endsAt.getTime() <= Date.now()) {
        throw new BadRequestException(t('voucher.alreadyOver'));
      }
      if (locked.budget > free) {
        throw new BadRequestException(
          t('voucher.fundTooLow', {
            free: vnd(Math.max(0, free)),
            budget: vnd(locked.budget),
          }),
        );
      }
      await manager.update(VoucherCampaign, id, {
        status: ACTIVE,
        approvedById: accountantId,
        approvedAt: new Date(),
      });
      await this.auditLog.record(manager, {
        actor: accountantId,
        action: AuditAction.VOUCHER_CAMPAIGN_APPROVED,
        targetType: AuditTargetType.VOUCHER_CAMPAIGN,
        targetId: id,
        data: {
          from: PENDING_APPROVAL,
          to: ACTIVE,
          budget: locked.budget,
          fundFree: free,
          capAtPlatformFee: locked.capAtPlatformFee,
        },
      });
      await this.notificationService.notifyAdmins(
        NotificationType.VOUCHER_CAMPAIGN_APPROVED,
        { campaignId: id, name: locked.name, budget: locked.budget },
        manager,
      );
    });
    this.logger.log(
      `Voucher campaign ${id} approved by user id=${accountantId}`,
    );
    return this.findOne(id);
  }

  async reject(
    id: number,
    accountantId: number,
    reason: string,
  ): Promise<VoucherCampaignResponse> {
    await this.dataSource.transaction(async (manager) => {
      const locked = await lockCampaign(manager, id);
      if (locked.status !== PENDING_APPROVAL) {
        throw new BadRequestException(t('voucher.notPendingApproval'));
      }
      await manager.update(VoucherCampaign, id, {
        status: REJECTED,
        rejectReason: reason,
      });
      await this.auditLog.record(manager, {
        actor: accountantId,
        action: AuditAction.VOUCHER_CAMPAIGN_REJECTED,
        targetType: AuditTargetType.VOUCHER_CAMPAIGN,
        targetId: id,
        data: { from: PENDING_APPROVAL, to: REJECTED, reason },
      });
      await this.notificationService.notifyAdmins(
        NotificationType.VOUCHER_CAMPAIGN_REJECTED,
        { campaignId: id, name: locked.name, reason },
        manager,
      );
    });
    this.logger.log(
      `Voucher campaign ${id} rejected by user id=${accountantId}`,
    );
    return this.findOne(id);
  }

  // Ends a running campaign early: what it hasn't spent is free again for
  // the next one.
  async end(
    id: number,
    accountantId: number,
  ): Promise<VoucherCampaignResponse> {
    const ended = await this.dataSource.transaction(async (manager) => {
      const result = await manager.update(
        VoucherCampaign,
        { id, status: ACTIVE },
        { status: ENDED, endedById: accountantId, endedAt: new Date() },
      );
      if (result.affected) {
        const campaign = await manager.findOneByOrFail(VoucherCampaign, { id });
        await this.auditLog.record(manager, {
          actor: accountantId,
          action: AuditAction.VOUCHER_CAMPAIGN_ENDED,
          targetType: AuditTargetType.VOUCHER_CAMPAIGN,
          targetId: id,
          data: {
            from: ACTIVE,
            to: ENDED,
            budget: campaign.budget,
            usedCount: campaign.usedCount,
          },
        });
        // The admin who runs the campaign learns it stopped.
        await this.notificationService.notifyAdmins(
          NotificationType.VOUCHER_CAMPAIGN_ENDED,
          endedNotice(campaign, 'manual'),
          manager,
        );
      }
      return result;
    });
    if (!ended.affected) {
      await this.findOrThrow(id);
      throw new BadRequestException(t('voucher.notActive'));
    }
    this.logger.log(`Voucher campaign ${id} ended by user id=${accountantId}`);
    return this.findOne(id);
  }

  // Time up or every voucher used: ended, and its unspent budget is free
  // again. (A budget too small for one more voucher is left to run out the
  // clock: what one more costs depends on the service.)
  @Cron(CronExpression.EVERY_MINUTE)
  async endFinished(now = new Date()): Promise<number> {
    if (this.isEnding) return 0;
    this.isEnding = true;
    try {
      const ended = await this.dataSource.transaction(async (manager) => {
        const result = await manager
          .createQueryBuilder()
          .update(VoucherCampaign)
          .set({ status: ENDED, endedAt: now })
          .where('status = :active', { active: ACTIVE })
          .andWhere('("endsAt" <= :now OR "usedCount" >= "quota")', { now })
          .returning([
            'id',
            'name',
            'budget',
            'spentAmount',
            'usedCount',
            'quota',
            'endsAt',
          ])
          .execute();
        const rows = (result.raw ?? []) as {
          id: number;
          name: string;
          budget: string | number;
          spentAmount: string | number;
          usedCount: number;
          quota: number;
          endsAt: Date;
        }[];
        for (const row of rows) {
          const reason =
            row.usedCount >= row.quota ? 'quota_used_up' : 'period_over';
          await this.auditLog.record(manager, {
            actor: SYSTEM_ACTOR,
            action: AuditAction.VOUCHER_CAMPAIGN_FINISHED,
            targetType: AuditTargetType.VOUCHER_CAMPAIGN,
            targetId: row.id,
            data: {
              from: ACTIVE,
              to: ENDED,
              reason,
              budget: Number(row.budget),
              usedCount: row.usedCount,
            },
          });
          await this.notificationService.notifyAdmins(
            NotificationType.VOUCHER_CAMPAIGN_ENDED,
            endedNotice(
              {
                id: row.id,
                name: row.name,
                budget: Number(row.budget),
                spentAmount: Number(row.spentAmount),
                usedCount: row.usedCount,
                quota: row.quota,
              },
              reason,
            ),
            manager,
          );
        }
        return rows.length;
      });
      if (ended) {
        this.logger.log(`${ended} voucher campaign(s) ended`);
      }
      return ended;
    } catch (error) {
      this.logger.error(`Ending voucher campaigns failed: ${String(error)}`);
      return 0;
    } finally {
      this.isEnding = false;
    }
  }

  // ── For hiring with a voucher (V3, accountant-voucher.md § 0.3) ─────────

  // Takes one voucher's discount out of the campaign's budget (§ B2 layer
  // 2): a single conditional UPDATE, so the budget and the quota can never
  // be overrun however many clients hire at once. Throws when the campaign
  // can't give it (not running, out of its period, quota or budget used up).
  // Call in the consultation's transaction, before
  // WalletService.holdVoucherSubsidy.
  async consumeBudget(
    manager: EntityManager,
    campaignId: number,
    discount: number,
  ): Promise<void> {
    if (!Number.isSafeInteger(discount) || discount <= 0) {
      throw new BadRequestException(t('voucher.campaignUnavailable'));
    }
    const result: [unknown[], number] = await manager.query(
      `UPDATE "VoucherCampaigns"
          SET "spentAmount" = "spentAmount" + $2,
              "usedCount" = "usedCount" + 1,
              "updatedAt" = now()
        WHERE "id" = $1
          AND "status" = 'active'
          AND now() BETWEEN "startsAt" AND "endsAt"
          AND "usedCount" < "quota"
          AND "spentAmount" + $2 <= "budget"`,
      [campaignId, discount],
    );
    if (result[1] !== 1) {
      throw new BadRequestException(t('voucher.campaignUnavailable'));
    }
  }

  // Gives a used voucher's discount back to its campaign when the
  // consultation is refunded (rejected, expired, cancelled, lawyer absent),
  // whatever the campaign's status: the money went back to the fund. Call
  // in the same transaction as WalletService.refundConsultation(subsidy).
  async releaseBudget(
    manager: EntityManager,
    campaignId: number,
    discount: number,
  ): Promise<void> {
    const result: [unknown[], number] = await manager.query(
      `UPDATE "VoucherCampaigns"
          SET "spentAmount" = "spentAmount" - $2,
              "usedCount" = "usedCount" - 1,
              "updatedAt" = now()
        WHERE "id" = $1 AND "spentAmount" >= $2 AND "usedCount" > 0`,
      [campaignId, discount],
    );
    if (result[1] !== 1) {
      throw new BadRequestException(t('voucher.campaignUnavailable'));
    }
  }

  // ── Helpers ────────────────────────────────────────────────────────────

  private async checkedFields(dto: VoucherCampaignDto, id: number | null) {
    const code = normalizeVoucherCode(dto.code);
    const fields = {
      name: dto.name,
      description: dto.description?.trim() || null,
      code,
      discountType: dto.discountType,
      discountValue: dto.discountValue,
      maxDiscount:
        dto.discountType === VoucherDiscountType.PERCENT
          ? (dto.maxDiscount ?? null)
          : null,
      minPrice: dto.minPrice ?? 0,
      capAtPlatformFee: dto.capAtPlatformFee ?? true,
      appliesTo: dto.appliesTo ?? VoucherAppliesTo.ALL,
      firstBookingOnly: dto.firstBookingOnly ?? false,
      quota: dto.quota,
      budget: dto.budget,
      startsAt: dto.startsAt,
      endsAt: dto.endsAt,
    };
    const { platformFeePercent } = await this.platformSettings.get();
    const violation = findCampaignViolation(fields, {
      platformFeePercent,
      now: new Date(),
    });
    if (violation) {
      throw new BadRequestException(
        t(VIOLATION_MESSAGE[violation], { fee: platformFeePercent }),
      );
    }
    if (
      code &&
      (await this.campaigns.existsBy({
        code,
        ...(id ? { id: Not(id) } : {}),
      }))
    ) {
      throw new BadRequestException(t('voucher.codeTaken'));
    }
    return fields;
  }

  private async findOrThrow(id: number): Promise<VoucherCampaign> {
    const campaign = await this.campaigns.findOne({
      where: { id },
      relations: { createdBy: true, approvedBy: true },
    });
    if (!campaign) throw new NotFoundException(t('voucher.campaignNotFound'));
    return campaign;
  }
}

const VIOLATION_MESSAGE: Record<CampaignViolation, MessageKey> = {
  code: 'voucher.codeInvalid',
  percent: 'voucher.percentInvalid',
  percentAboveFee: 'voucher.percentAboveFee',
  fixed: 'voucher.fixedInvalid',
  maxDiscount: 'voucher.maxDiscountFixed',
  maxDiscountInvalid: 'voucher.maxDiscountInvalid',
  period: 'voucher.periodInvalid',
  periodOver: 'voucher.periodOver',
  budget: 'voucher.budgetTooSmall',
};

async function lockCampaign(
  manager: EntityManager,
  id: number,
): Promise<VoucherCampaign> {
  const campaign = await manager
    .createQueryBuilder(VoucherCampaign, 'campaign')
    .setLock('pessimistic_write')
    .where('campaign.id = :id', { id })
    .getOne();
  if (!campaign) throw new NotFoundException(t('voucher.campaignNotFound'));
  return campaign;
}

// What the admins are told when a running campaign stops.
function endedNotice(
  campaign: Pick<
    VoucherCampaign,
    'id' | 'name' | 'budget' | 'spentAmount' | 'usedCount' | 'quota'
  >,
  reason: 'manual' | 'period_over' | 'quota_used_up',
) {
  return {
    campaignId: campaign.id,
    name: campaign.name,
    reason,
    usedCount: campaign.usedCount,
    quota: campaign.quota,
    amount: campaign.spentAmount,
    budget: campaign.budget,
  };
}

function vnd(amount: number): string {
  return `${formatVnd(amount)}đ`;
}

// A campaign's terms as the audit log keeps them.
function campaignTerms(campaign: Partial<VoucherCampaign>) {
  return {
    name: campaign.name,
    code: campaign.code,
    discountType: campaign.discountType,
    discountValue: campaign.discountValue,
    maxDiscount: campaign.maxDiscount,
    minPrice: campaign.minPrice,
    budget: campaign.budget,
    quota: campaign.quota,
    capAtPlatformFee: campaign.capAtPlatformFee,
    startsAt: campaign.startsAt,
    endsAt: campaign.endsAt,
  };
}
