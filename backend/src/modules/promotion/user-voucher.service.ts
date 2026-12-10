import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { Paginated, paginate } from 'src/common/pagination';
import { Role } from 'src/global/globalEnum';
import { t } from 'src/i18n/messages';
import { DataSource, EntityManager } from 'typeorm';
import { AuditLogService } from '../audit-log/audit-log.service';
import {
  AuditAction,
  AuditTargetType,
} from '../audit-log/enums/audit-log.enums';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import {
  CampaignVoucherQueryDto,
  GrantVouchersDto,
  MyVoucherQueryDto,
} from './dto/user-voucher.dto';
import { UserVoucher } from './entities/user-voucher.entity';
import { VoucherCampaign } from './entities/voucher-campaign.entity';
import { VoucherCampaignStatus } from './enums/promotion.enums';
import {
  UserVoucherSource,
  UserVoucherStatus,
  VoucherAudience,
} from './enums/user-voucher.enums';
import {
  CampaignVoucherResponse,
  GrantVouchersResult,
  MyVoucherResponse,
  toCampaignVoucherResponse,
  toMyVoucherResponse,
} from './user-voucher.mapper';
import {
  HIRED_CONSULTATION_STATUSES,
  normalizeEmails,
  unmatchedEmails,
} from './user-voucher.rules';
import { normalizeVoucherCode, VOUCHER_CODE_PATTERN } from './voucher.rules';

const { AVAILABLE, USED, EXPIRED } = UserVoucherStatus;

// Vouchers in clients' hands (accountant-voucher.md § B4 step 3, B6, B7,
// V2): a client adds one by typing a running campaign's code, or the admin
// hands a running campaign's voucher to an audience (bell + push). One per
// client per campaign, whichever way it came (the table's unique key).
// Spending one on a consultation is V3.
@Injectable()
export class UserVoucherService {
  private readonly logger = new Logger(UserVoucherService.name);
  private isExpiring = false;

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly notificationService: NotificationService,
    private readonly auditLog: AuditLogService,
  ) {}

  // ── The client ─────────────────────────────────────────────────────────

  // One tab of the client's "Ví voucher". An unused voucher of a campaign
  // that is over counts as expired at once, before the cron marks it.
  async findMine(
    userId: number,
    query: MyVoucherQueryDto,
    now = new Date(),
  ): Promise<Paginated<MyVoucherResponse>> {
    const tab = query.status ?? AVAILABLE;
    const qb = this.dataSource.manager
      .createQueryBuilder(UserVoucher, 'voucher')
      .innerJoinAndSelect('voucher.campaign', 'campaign')
      .where('voucher.userId = :userId', { userId });
    const running = `campaign.status = :active AND campaign.endsAt > :now`;
    const params = { active: VoucherCampaignStatus.ACTIVE, now };
    if (tab === AVAILABLE) {
      qb.andWhere(`voucher.status = :available AND ${running}`, {
        ...params,
        available: AVAILABLE,
      })
        // The one running out first on top.
        .orderBy('campaign.endsAt', 'ASC');
    } else if (tab === USED) {
      qb.andWhere('voucher.status = :used', { used: USED }).orderBy(
        'voucher.usedAt',
        'DESC',
      );
    } else {
      qb.andWhere(
        `(voucher.status = :expired OR (voucher.status = :available AND NOT (${running})))`,
        { ...params, expired: EXPIRED, available: AVAILABLE },
      ).orderBy('campaign.endsAt', 'DESC');
    }
    qb.addOrderBy('voucher.id', 'DESC');
    const { items, meta } = await paginate(qb, query);
    return {
      items: items.map((voucher) => toMyVoucherResponse(voucher, now)),
      meta,
    };
  }

  // Adds a running campaign's voucher by its code. Drafts and campaigns
  // still waiting for approval answer like a code that doesn't exist.
  async claim(userId: number, rawCode: string): Promise<MyVoucherResponse> {
    const code = normalizeVoucherCode(rawCode);
    if (!code || !VOUCHER_CODE_PATTERN.test(code)) {
      throw new BadRequestException(t('voucher.codeNotFound'));
    }
    const id = await this.dataSource.transaction(async (manager) => {
      const campaign = await manager.findOneBy(VoucherCampaign, { code });
      if (
        !campaign ||
        (campaign.status !== VoucherCampaignStatus.ACTIVE &&
          campaign.status !== VoucherCampaignStatus.ENDED)
      ) {
        throw new BadRequestException(t('voucher.codeNotFound'));
      }
      if (
        campaign.status === VoucherCampaignStatus.ENDED ||
        campaign.endsAt.getTime() <= Date.now()
      ) {
        throw new BadRequestException(t('voucher.codeOver'));
      }
      if (campaign.firstBookingOnly && (await hasHired(manager, userId))) {
        throw new BadRequestException(t('voucher.firstBookingOnly'));
      }
      const rows: { id: number }[] = await manager.query(
        `INSERT INTO "UserVouchers" ("campaignId", "userId", "source")
         VALUES ($1, $2, $3)
         ON CONFLICT ("campaignId", "userId") DO NOTHING
         RETURNING "id"`,
        [campaign.id, userId, UserVoucherSource.CODE],
      );
      if (rows.length === 0) {
        throw new ConflictException(t('voucher.alreadyClaimed'));
      }
      return rows[0].id;
    });
    this.logger.log(`User id=${userId} added voucher ${id} by code`);
    const voucher = await this.dataSource.manager.findOneOrFail(UserVoucher, {
      where: { id },
      relations: { campaign: true },
    });
    return toMyVoucherResponse(voucher, new Date());
  }

  // ── The admin ──────────────────────────────────────────────────────────

  // Hands a running campaign's voucher to every active client account in
  // the audience that doesn't hold one yet, each with a bell and a push.
  // A first-booking-only campaign leaves out clients who already hired.
  // Under a share lock on the campaign, so the accountant ending it waits
  // for the hand-out to finish (and the expiry cron then catches these
  // vouchers too).
  async grant(
    adminId: number,
    campaignId: number,
    dto: GrantVouchersDto,
  ): Promise<GrantVouchersResult> {
    const emails =
      dto.audience === VoucherAudience.EMAILS
        ? normalizeEmails(dto.emails ?? [])
        : [];
    const result = await this.dataSource.transaction(async (manager) => {
      const campaign = await manager
        .createQueryBuilder(VoucherCampaign, 'campaign')
        .setLock('pessimistic_read')
        .where('campaign.id = :campaignId', { campaignId })
        .getOne();
      if (!campaign) {
        throw new NotFoundException(t('voucher.campaignNotFound'));
      }
      if (campaign.status !== VoucherCampaignStatus.ACTIVE) {
        throw new BadRequestException(t('voucher.notActive'));
      }
      if (campaign.endsAt.getTime() <= Date.now()) {
        throw new BadRequestException(t('voucher.alreadyOver'));
      }

      const params: unknown[] = [
        campaignId,
        UserVoucherSource.GRANTED,
        Role.USER,
        HIRED_CONSULTATION_STATUSES,
        campaign.firstBookingOnly,
      ];
      const filters: string[] = [];
      if (dto.audience === VoucherAudience.REGISTERED_SINCE) {
        // created_At is a timestamp without time zone, written by now() in
        // the session's zone: compare in that zone, whatever the Node
        // process's own zone is.
        params.push(dto.registeredSince);
        filters.push(
          `u."created_At" >= ($${params.length}::timestamptz AT TIME ZONE current_setting('TimeZone'))`,
        );
      } else if (dto.audience === VoucherAudience.NEVER_HIRED) {
        filters.push(`NOT ${HIRED_SQL}`);
      } else if (dto.audience === VoucherAudience.EMAILS) {
        params.push(emails);
        filters.push(`lower(u."email") = ANY($${params.length})`);
      }
      const rows: {
        matched: number;
        eligible: number;
        emails: string[];
        grantedIds: number[];
      }[] = await manager.query(
        `WITH audience AS (
           SELECT u."id", lower(u."email") AS "email", ${HIRED_SQL} AS "hired"
             FROM "Users" u
            WHERE u."role" = $3
              AND u."isActive"
              AND u."deletedAt" IS NULL
              ${filters.map((filter) => `AND ${filter}`).join(' ')}
         ), eligible AS (
           SELECT "id" FROM audience WHERE NOT ($5 AND "hired")
         ), inserted AS (
           INSERT INTO "UserVouchers" ("campaignId", "userId", "source")
           SELECT $1, "id", $2::"uservouchers_source_enum" FROM eligible
           ON CONFLICT ("campaignId", "userId") DO NOTHING
           RETURNING "userId"
         )
         SELECT (SELECT count(*)::int FROM audience) AS "matched",
                (SELECT count(*)::int FROM eligible) AS "eligible",
                (SELECT coalesce(array_agg("email"), '{}') FROM audience) AS "emails",
                (SELECT coalesce(array_agg("userId"), '{}') FROM inserted) AS "grantedIds"`,
        params,
      );
      const { matched, eligible, grantedIds } = rows[0];
      const outcome: GrantVouchersResult = {
        granted: grantedIds.length,
        alreadyHad: eligible - grantedIds.length,
        skipped: matched - eligible,
        notFound:
          dto.audience === VoucherAudience.EMAILS
            ? unmatchedEmails(emails, rows[0].emails)
            : [],
      };

      await this.notificationService.notifyUsers(
        grantedIds,
        NotificationType.VOUCHER_GRANTED,
        {
          campaignId,
          name: campaign.name,
          discountType: campaign.discountType,
          discountValue: campaign.discountValue,
          maxDiscount: campaign.maxDiscount,
          endsAt: campaign.endsAt.toISOString(),
        },
        manager,
      );
      await this.auditLog.record(manager, {
        actor: adminId,
        action: AuditAction.VOUCHER_CAMPAIGN_GRANTED,
        targetType: AuditTargetType.VOUCHER_CAMPAIGN,
        targetId: campaignId,
        data: {
          name: campaign.name,
          audience: dto.audience,
          registeredSince:
            dto.audience === VoucherAudience.REGISTERED_SINCE
              ? dto.registeredSince
              : undefined,
          emailCount:
            dto.audience === VoucherAudience.EMAILS ? emails.length : undefined,
          granted: outcome.granted,
          alreadyHad: outcome.alreadyHad,
          skipped: outcome.skipped,
          notFound: outcome.notFound.length || undefined,
        },
      });
      return outcome;
    });
    this.logger.log(
      `Voucher campaign ${campaignId}: ${result.granted} voucher(s) handed out by user id=${adminId}`,
    );
    return result;
  }

  // Who holds a campaign's voucher, newest first.
  async findForCampaign(
    campaignId: number,
    query: CampaignVoucherQueryDto,
    now = new Date(),
  ): Promise<Paginated<CampaignVoucherResponse>> {
    const exists = await this.dataSource.manager.existsBy(VoucherCampaign, {
      id: campaignId,
    });
    if (!exists) throw new NotFoundException(t('voucher.campaignNotFound'));
    const qb = this.dataSource.manager
      .createQueryBuilder(UserVoucher, 'voucher')
      .innerJoinAndSelect('voucher.campaign', 'campaign')
      // A deleted account still shows (anonymised after the grace period).
      .withDeleted()
      .innerJoinAndSelect('voucher.user', 'user')
      .where('voucher.campaignId = :campaignId', { campaignId })
      .orderBy('voucher.createdAt', 'DESC')
      .addOrderBy('voucher.id', 'DESC');
    if (query.status) {
      qb.andWhere('voucher.status = :status', { status: query.status });
    }
    const { items, meta } = await paginate(qb, query);
    return {
      items: items.map((voucher) => toCampaignVoucherResponse(voucher, now)),
      meta,
    };
  }

  // ── Expiry ─────────────────────────────────────────────────────────────

  // Unused vouchers of campaigns that are over (ended by the accountant or
  // by VoucherCampaignService.endFinished, or out of time) become expired.
  @Cron(CronExpression.EVERY_MINUTE)
  async expireFinished(now = new Date()): Promise<number> {
    if (this.isExpiring) return 0;
    this.isExpiring = true;
    try {
      const result: [unknown[], number] = await this.dataSource.query(
        `UPDATE "UserVouchers" v
            SET "status" = $1, "updatedAt" = now()
           FROM "VoucherCampaigns" c
          WHERE v."campaignId" = c."id"
            AND v."status" = $2
            AND (c."status" = $3 OR c."endsAt" <= $4)`,
        [EXPIRED, AVAILABLE, VoucherCampaignStatus.ENDED, now],
      );
      const expired = result[1];
      if (expired) this.logger.log(`${expired} voucher(s) expired`);
      return expired;
    } catch (error) {
      this.logger.error(`Expiring vouchers failed: ${String(error)}`);
      return 0;
    } finally {
      this.isExpiring = false;
    }
  }
}

// Whether user u has hired (HIRED_CONSULTATION_STATUSES as $4).
const HIRED_SQL = `EXISTS (
  SELECT 1 FROM "Consultations" c
   WHERE c."userId" = u."id" AND c."status"::text = ANY($4)
)`;

async function hasHired(
  manager: EntityManager,
  userId: number,
): Promise<boolean> {
  const rows: unknown[] = await manager.query(
    `SELECT 1 FROM "Consultations"
      WHERE "userId" = $1 AND "status"::text = ANY($2)
      LIMIT 1`,
    [userId, HIRED_CONSULTATION_STATUSES],
  );
  return rows.length > 0;
}
