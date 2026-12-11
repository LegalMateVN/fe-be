import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Paginated, paginate } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { AuditLogService } from '../audit-log/audit-log.service';
import {
  AuditAction,
  AuditTargetType,
} from '../audit-log/enums/audit-log.enums';
import { FeePromotionOffer } from '../lawyer/lawyer-fee.rules';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { PracticeArea } from '../practice-area/entities/practice-area.entity';
import { HIRED_CONSULTATION_STATUSES } from '../promotion/user-voucher.rules';
import { User } from '../user/entities/user.entity';
import {
  CreateFeePromotionDto,
  FEE_PROMOTION_MAX_DAYS,
  FeePromotionQueryDto,
} from './dto/fee-promotion.dto';
import { LawyerFeePromotionMember } from './entities/lawyer-fee-promotion-member.entity';
import { LawyerFeePromotion } from './entities/lawyer-fee-promotion.entity';
import {
  FeePromotionAudience,
  FeePromotionStatus,
} from './enums/fee-promotion.enums';
import {
  CreatedFeePromotionResponse,
  FeePromotionMemberResponse,
  FeePromotionResponse,
  toFeePromotionResponse,
} from './fee-promotion.mapper';

const DAY_MS = 24 * 60 * 60 * 1000;

// SQL for "this programme is running at $now" on alias p.
export const RUNNING_SQL = (now: string) =>
  `p."endedAt" IS NULL AND p."startsAt" <= ${now} AND p."endsAt" > ${now}`;

interface OfferRow {
  id: number;
  name: string;
  feePercent: string | number;
  endsAt: Date;
  max: number | null;
}

// Fee programmes for lawyers (accountant-voucher.md § B8 L2): the admin
// makes one (a lower platform fee for a while, for every lawyer, those of
// some practice areas, or a list, at most N consultations each) and may
// end it early; the accountant follows along. The lawyer gets the lowest
// fee of everything running for them, fixed when the client hires
// (lawyer-fee.rules.ts hireFee). Who is in and their notices:
// FeePromotionNoticeService.
@Injectable()
export class FeePromotionService {
  private readonly logger = new Logger(FeePromotionService.name);

  constructor(
    @InjectRepository(LawyerFeePromotion)
    private readonly promotions: Repository<LawyerFeePromotion>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly platformSettingsService: PlatformSettingsService,
    private readonly auditLog: AuditLogService,
  ) {}

  // ── The lawyer's fee ───────────────────────────────────────────────────

  // The running programmes a lawyer is in, with what is left of each
  // one's limit. At hire time (`lock`) the lawyer's member rows of the
  // programmes with a limit are locked first, so two clients hiring them at
  // once can't both take the last consultation of a limit: the second waits,
  // then counts the first. Programmes without a limit aren't locked, so
  // hires of the same lawyer don't queue up behind each other for nothing.
  async offersFor(
    manager: EntityManager,
    lawyerProfileId: number,
    now: Date,
    { lock = false }: { lock?: boolean } = {},
  ): Promise<FeePromotionOffer[]> {
    if (lock) {
      await manager.query(
        `SELECT 1
           FROM "LawyerFeePromotionMembers" m
           JOIN "LawyerFeePromotions" p ON p."id" = m."promotionId"
          WHERE m."lawyerProfileId" = $1 AND ${RUNNING_SQL('$2')}
            AND p."maxConsultationsPerLawyer" IS NOT NULL
          ORDER BY p."id"
          FOR UPDATE OF m`,
        [lawyerProfileId, now],
      );
    }
    const rows: OfferRow[] = await manager.query(
      `SELECT p."id", p."name", p."feePercent", p."endsAt",
              p."maxConsultationsPerLawyer" AS "max"
         FROM "LawyerFeePromotionMembers" m
         JOIN "LawyerFeePromotions" p ON p."id" = m."promotionId"
        WHERE m."lawyerProfileId" = $1 AND ${RUNNING_SQL('$2')}
        ORDER BY p."id"`,
      [lawyerProfileId, now],
    );
    if (rows.length === 0) return [];
    const limited = rows.filter((row) => row.max !== null).map((row) => row.id);
    const used = limited.length
      ? await this.usedBy(manager, lawyerProfileId, limited)
      : new Map<number, number>();
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      percent: Number(row.feePercent),
      endsAt: new Date(row.endsAt),
      maxConsultations: row.max,
      remaining:
        row.max === null
          ? null
          : Math.max(0, row.max - (used.get(row.id) ?? 0)),
    }));
  }

  // Consultations a lawyer was hired for at each programme's fee; refused,
  // expired and cancelled ones give their place back.
  private async usedBy(
    manager: EntityManager,
    lawyerProfileId: number,
    promotionIds: number[],
  ): Promise<Map<number, number>> {
    const rows: { id: number; used: number }[] = await manager.query(
      `SELECT "feePromotionId" AS "id", count(*)::int AS "used"
         FROM "Consultations"
        WHERE "lawyerProfileId" = $1
          AND "feePromotionId" = ANY($2::int[])
          AND "status"::text = ANY($3::text[])
        GROUP BY "feePromotionId"`,
      [lawyerProfileId, promotionIds, HIRED_CONSULTATION_STATUSES],
    );
    return new Map(rows.map((row) => [row.id, row.used]));
  }

  // ── The admin ──────────────────────────────────────────────────────────

  async findAll(
    query: FeePromotionQueryDto,
  ): Promise<Paginated<FeePromotionResponse>> {
    const now = new Date();
    const qb = this.promotions
      .createQueryBuilder('p')
      .addSelect(
        `CASE WHEN ${RUNNING_SQL(':now')} THEN 0
              WHEN p."endedAt" IS NULL AND p."startsAt" > :now THEN 1
              ELSE 2 END`,
        'status_rank',
      )
      // Running first, then the ones to come, then the past.
      .orderBy('status_rank', 'ASC')
      .addOrderBy('p.createdAt', 'DESC')
      .addOrderBy('p.id', 'DESC')
      .setParameter('now', now);
    if (query.status === FeePromotionStatus.RUNNING) {
      qb.where(RUNNING_SQL(':now'));
    } else if (query.status === FeePromotionStatus.SCHEDULED) {
      qb.where('p."endedAt" IS NULL AND p."startsAt" > :now');
    } else if (query.status === FeePromotionStatus.ENDED) {
      qb.where('(p."endedAt" IS NOT NULL OR p."endsAt" <= :now)');
    }
    const { items, meta } = await paginate(qb, query);
    return { items: await this.respond(items, now), meta };
  }

  async findOne(id: number): Promise<FeePromotionResponse> {
    const promotion = await this.promotions.findOneBy({ id });
    if (!promotion) throw new NotFoundException(t('feePromotion.notFound'));
    const [response] = await this.respond([promotion], new Date());
    return response;
  }

  async create(
    adminId: number,
    dto: CreateFeePromotionDto,
  ): Promise<CreatedFeePromotionResponse> {
    const now = new Date();
    const { platformFeePercent: standard } =
      await this.platformSettingsService.get();
    if (dto.feePercent >= standard) {
      throw new BadRequestException(
        t('feePromotion.feeNotLower', { standard }),
      );
    }
    // A start in the past (the form's "now", a slow request) means now.
    const startsAt =
      dto.startsAt.getTime() < now.getTime() ? now : dto.startsAt;
    if (
      dto.endsAt.getTime() <= startsAt.getTime() ||
      dto.endsAt.getTime() <= now.getTime()
    ) {
      throw new BadRequestException(t('feePromotion.periodInvalid'));
    }
    if (
      dto.endsAt.getTime() - startsAt.getTime() >
      FEE_PROMOTION_MAX_DAYS * DAY_MS
    ) {
      throw new BadRequestException(
        t('feePromotion.periodTooLong', { days: FEE_PROMOTION_MAX_DAYS }),
      );
    }

    const { id, notFound } = await this.dataSource.transaction(
      async (manager) => {
        const practiceAreas =
          dto.audience === FeePromotionAudience.PRACTICE_AREAS
            ? await this.practiceAreasOrThrow(
                manager,
                dto.practiceAreaIds ?? [],
              )
            : [];
        const lawyers =
          dto.audience === FeePromotionAudience.LAWYERS
            ? await this.approvedLawyersByEmail(manager, dto.emails ?? [])
            : null;
        if (lawyers && lawyers.found.length === 0) {
          throw new BadRequestException(t('feePromotion.noLawyerFound'));
        }

        const promotion = await manager.save(
          manager.create(LawyerFeePromotion, {
            name: dto.name,
            description: dto.description?.length ? dto.description : null,
            feePercent: dto.feePercent,
            startsAt,
            endsAt: dto.endsAt,
            audience: dto.audience,
            practiceAreas,
            maxConsultationsPerLawyer: dto.maxConsultationsPerLawyer ?? null,
            createdById: adminId,
          }),
        );
        // A list programme's lawyers are known now; they are told once it
        // runs. The others join through the every-minute job.
        if (lawyers) {
          await manager.insert(
            LawyerFeePromotionMember,
            lawyers.found.map((lawyerProfileId) => ({
              promotionId: promotion.id,
              lawyerProfileId,
            })),
          );
        }
        await this.auditLog.record(manager, {
          actor: adminId,
          action: AuditAction.LAWYER_FEE_PROMOTION_CREATED,
          targetType: AuditTargetType.LAWYER_FEE_PROMOTION,
          targetId: promotion.id,
          data: {
            name: promotion.name,
            feePercent: promotion.feePercent,
            standardPercent: standard,
            startsAt: startsAt.toISOString(),
            endsAt: promotion.endsAt.toISOString(),
            audience: promotion.audience,
            practiceAreas: practiceAreas.map((area) => area.name),
            lawyerCount: lawyers?.found.length ?? null,
            maxConsultationsPerLawyer: promotion.maxConsultationsPerLawyer,
          },
        });
        return { id: promotion.id, notFound: lawyers?.notFound ?? [] };
      },
    );
    this.logger.log(`Fee programme ${id} created by user id=${adminId}`);
    return { ...(await this.findOne(id)), notFound };
  }

  // Ends it now (or calls it off before it starts). Consultations already
  // hired keep their fee; lawyers who were told they are in hear it ended.
  async end(id: number, adminId: number): Promise<FeePromotionResponse> {
    await this.dataSource.transaction(async (manager) => {
      const now = new Date();
      const result: [{ id: number }[], number] = await manager.query(
        `UPDATE "LawyerFeePromotions"
            SET "endedAt" = $2, "endedById" = $3, "updatedAt" = $2
          WHERE "id" = $1 AND "endedAt" IS NULL AND "endsAt" > $2
          RETURNING "id"`,
        [id, now, adminId],
      );
      if (result[1] !== 1) {
        const exists = await manager.existsBy(LawyerFeePromotion, { id });
        throw exists
          ? new BadRequestException(t('feePromotion.alreadyEnded'))
          : new NotFoundException(t('feePromotion.notFound'));
      }
      await this.auditLog.record(manager, {
        actor: adminId,
        action: AuditAction.LAWYER_FEE_PROMOTION_ENDED,
        targetType: AuditTargetType.LAWYER_FEE_PROMOTION,
        targetId: id,
        data: { endedAt: now.toISOString() },
      });
    });
    this.logger.log(`Fee programme ${id} ended by user id=${adminId}`);
    return this.findOne(id);
  }

  async members(
    id: number,
    query: FeePromotionQueryDto,
  ): Promise<Paginated<FeePromotionMemberResponse>> {
    if (!(await this.promotions.existsBy({ id }))) {
      throw new NotFoundException(t('feePromotion.notFound'));
    }
    const qb = this.dataSource
      .getRepository(LawyerFeePromotionMember)
      .createQueryBuilder('m')
      .innerJoinAndSelect('m.lawyerProfile', 'lawyer')
      .innerJoinAndSelect('lawyer.user', 'user')
      .withDeleted()
      .where('m.promotionId = :id', { id })
      .orderBy('m.joinedAt', 'ASC')
      .addOrderBy('m.lawyerProfileId', 'ASC');
    const { items, meta } = await paginate(qb, query);
    const used = new Map<number, number>();
    if (items.length) {
      const rows: { lawyerProfileId: number; used: number }[] =
        await this.dataSource.query(
          `SELECT "lawyerProfileId", count(*)::int AS "used"
             FROM "Consultations"
            WHERE "feePromotionId" = $1
              AND "lawyerProfileId" = ANY($2::int[])
              AND "status"::text = ANY($3::text[])
            GROUP BY "lawyerProfileId"`,
          [
            id,
            items.map((item) => item.lawyerProfileId),
            HIRED_CONSULTATION_STATUSES,
          ],
        );
      for (const row of rows) used.set(row.lawyerProfileId, row.used);
    }
    return {
      items: items.map((item) => ({
        lawyerProfileId: item.lawyerProfileId,
        slug: item.lawyerProfile!.slug,
        name: item.lawyerProfile!.user.name,
        email: item.lawyerProfile!.user.email,
        joinedAt: item.joinedAt,
        notified: item.joinedSentAt !== null,
        usedCount: used.get(item.lawyerProfileId) ?? 0,
      })),
      meta,
    };
  }

  // ── Helpers ────────────────────────────────────────────────────────────

  private async practiceAreasOrThrow(
    manager: EntityManager,
    ids: number[],
  ): Promise<PracticeArea[]> {
    const unique = [...new Set(ids)];
    const areas = await manager.findBy(PracticeArea, { id: In(unique) });
    if (areas.length !== unique.length) {
      throw new BadRequestException(t('feePromotion.practiceAreaNotFound'));
    }
    return areas;
  }

  // Approved lawyers' profiles by their account emails, and the emails
  // that are not one.
  private async approvedLawyersByEmail(
    manager: EntityManager,
    emails: string[],
  ): Promise<{ found: number[]; notFound: string[] }> {
    const wanted = [
      ...new Set(emails.map((email) => email.trim().toLowerCase())),
    ];
    const rows: { id: number; email: string }[] = await manager.query(
      `SELECT lp."id", lower(u."email") AS "email"
         FROM "LawyerProfiles" lp
         JOIN "Users" u ON u."id" = lp."userId"
        WHERE lower(u."email") = ANY($1::text[])
          AND lp."verificationStatus" = 'approved'
          AND u."deletedAt" IS NULL`,
      [wanted],
    );
    const byEmail = new Map(rows.map((row) => [row.email, row.id]));
    return {
      found: [...new Set(rows.map((row) => row.id))],
      notFound: wanted.filter((email) => !byEmail.has(email)),
    };
  }

  // Practice areas, the people and the counts, in a few queries for the
  // whole page.
  private async respond(
    items: LawyerFeePromotion[],
    now: Date,
  ): Promise<FeePromotionResponse[]> {
    if (items.length === 0) return [];
    const ids = items.map((item) => item.id);
    const withAreas = await this.promotions.find({
      where: { id: In(ids) },
      relations: { practiceAreas: true },
      select: { id: true, practiceAreas: { id: true, name: true } },
    });
    const areas = new Map(
      withAreas.map((item) => [item.id, item.practiceAreas ?? []]),
    );
    const peopleIds = [
      ...new Set(
        items.flatMap((item) =>
          item.endedById
            ? [item.createdById, item.endedById]
            : [item.createdById],
        ),
      ),
    ];
    const people = new Map(
      (
        await this.dataSource.manager.find(User, {
          where: { id: In(peopleIds) },
          select: ['id', 'name'],
          withDeleted: true,
        })
      ).map((user) => [user.id, user]),
    );
    const counts: { id: number; members: number; used: number }[] =
      await this.dataSource.query(
        `SELECT p."id",
                (SELECT count(*)::int FROM "LawyerFeePromotionMembers" m
                  WHERE m."promotionId" = p."id") AS "members",
                (SELECT count(*)::int FROM "Consultations" c
                  WHERE c."feePromotionId" = p."id"
                    AND c."status"::text = ANY($2::text[])) AS "used"
           FROM "LawyerFeePromotions" p
          WHERE p."id" = ANY($1::int[])`,
        [ids, HIRED_CONSULTATION_STATUSES],
      );
    const countOf = new Map(counts.map((row) => [row.id, row]));
    return items.map((item) => {
      item.practiceAreas = areas.get(item.id) ?? [];
      item.createdBy = people.get(item.createdById);
      item.endedBy = item.endedById
        ? (people.get(item.endedById) ?? null)
        : null;
      const count = countOf.get(item.id);
      return toFeePromotionResponse(
        item,
        { memberCount: count?.members ?? 0, usedCount: count?.used ?? 0 },
        now,
      );
    });
  }
}
