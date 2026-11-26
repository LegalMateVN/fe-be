import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PageMetaDto, paginate } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import { LessThan, MoreThan, Repository, SelectQueryBuilder } from 'typeorm';
import {
  ConsultationService,
  TimeRange,
} from '../consultation/consultation.service';
import { ConsultationStatus } from '../consultation/enums/consultation.enums';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { QueryReviewsDto } from '../review/dto/review.dto';
import { PublicReview, ReviewService } from '../review/review.service';
import { UserService } from '../user/user.service';
import {
  LawyerDirectorySort,
  QueryLawyerDirectoryDto,
} from './dto/lawyer-directory.dto';
import { LawyerAvailability } from './entities/lawyer-availability.entity';
import { LawyerProfile } from './entities/lawyer-profile.entity';
import { LawyerService } from './entities/lawyer-service.entity';
import { AvailabilityStatus, VerificationStatus } from './enums/lawyer.enums';
import { toDirectoryItem, toPublicProfile } from './lawyer.mapper';

export type LawyerDirectoryItem = ReturnType<typeof toDirectoryItem>;
export type LawyerPublicProfile = ReturnType<typeof toPublicProfile>;
// isListed: whether users can see the page yet (approved).
export type LawyerPreview = LawyerPublicProfile & { isListed: boolean };

// What the booking panel needs: the open windows and the booked time inside
// them for the next scheduleHorizonDays, plus the rules it explains. Start
// times are cut client-side in steps of slotStepMinutes (see
// phase2-data-model.md §3.1), so one response serves every duration.
export interface LawyerAvailabilityResponse {
  from: Date;
  to: Date;
  windows: TimeRange[];
  busy: TimeRange[];
  rules: {
    slotStepMinutes: number;
    scheduleHorizonDays: number;
    requestResponseHours: number;
    instantResponseSeconds: number;
    cancelCutoffMinutes: number;
  };
}

// Only approved profiles of active accounts are ever visible to users
// (deleted accounts are left out by the user join, see User.deletedAt).
const VISIBLE =
  'profile.verificationStatus = :approved AND user.isActive = true';

// The public lawyer list and profile pages.
@Injectable()
export class LawyerDirectoryService {
  constructor(
    @InjectRepository(LawyerProfile)
    private readonly profileRepository: Repository<LawyerProfile>,
    @InjectRepository(LawyerAvailability)
    private readonly availabilityRepository: Repository<LawyerAvailability>,
    @InjectRepository(LawyerService)
    private readonly serviceRepository: Repository<LawyerService>,
    private readonly userService: UserService,
    private readonly reviewService: ReviewService,
    private readonly consultationService: ConsultationService,
    private readonly platformSettingsService: PlatformSettingsService,
  ) {}

  async findAll(
    query: QueryLawyerDirectoryDto,
  ): Promise<{ items: LawyerDirectoryItem[]; meta: PageMetaDto }> {
    const qb = this.profileRepository
      .createQueryBuilder('profile')
      .innerJoinAndSelect('profile.user', 'user')
      .leftJoinAndSelect('profile.practiceAreas', 'practiceArea')
      .where(VISIBLE, { approved: VerificationStatus.APPROVED });

    // EXISTS instead of filtering the join, so a matching lawyer still
    // comes back with all of their practice areas.
    if (query.practiceArea?.trim()) {
      qb.andWhere(
        `EXISTS (SELECT 1 FROM "LawyerPracticeAreas" lpa INNER JOIN "PracticeAreas" pa ON pa.id = lpa."practiceAreaId" WHERE lpa."lawyerProfileId" = profile.id AND pa.slug = :areaSlug AND pa."isActive" = true)`,
        { areaSlug: query.practiceArea.trim() },
      );
    }
    const search = query.search?.trim();
    if (search) {
      qb.andWhere('unaccent(LOWER(user.name)) LIKE unaccent(LOWER(:search))', {
        search: `%${search}%`,
      });
    }
    if (query.province?.trim()) {
      qb.andWhere('profile.province = :province', {
        province: query.province.trim(),
      });
    }
    // At least one bookable service in the range, not "the cheapest one":
    // a lawyer offering a 300k and a 2M service suits both budgets.
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      qb.andWhere(
        `EXISTS (SELECT 1 FROM "LawyerServices" s WHERE s."lawyerProfileId" = profile.id AND s."isActive" = true AND s.price >= :minPrice AND s.price <= :maxPrice)`,
        {
          minPrice: query.minPrice ?? 0,
          maxPrice: query.maxPrice ?? Number.MAX_SAFE_INTEGER,
        },
      );
    }
    // The same conditions POST /consultations/instant checks, so a lawyer
    // listed here can be asked.
    if (query.availableNow) {
      qb.andWhere('profile.availabilityStatus = :availableNow', {
        availableNow: AvailabilityStatus.AVAILABLE_NOW,
      })
        .andWhere('profile.isAcceptingRequests = true')
        .andWhere(
          `EXISTS (SELECT 1 FROM "LawyerServices" s WHERE s."lawyerProfileId" = profile.id AND s."isActive" = true AND s."allowInstant" = true)`,
        )
        .andWhere(
          `NOT EXISTS (SELECT 1 FROM "Consultations" c WHERE c."lawyerProfileId" = profile.id AND c.status = :inProgress AND c."endAt" > :inSessionEndAfter)`,
          {
            inProgress: ConsultationStatus.IN_PROGRESS,
            inSessionEndAfter:
              await this.consultationService.inSessionEndAfter(),
          },
        );
    }
    if (query.minRating) {
      qb.andWhere('profile.avgRating >= :minRating', {
        minRating: query.minRating,
      });
    }
    if (query.slugs?.length) {
      qb.andWhere('profile.slug IN (:...slugs)', { slugs: query.slugs });
    }

    applySort(qb, query.sort ?? LawyerDirectorySort.RATING);

    const { items, meta } = await paginate(qb, query);
    const ids = items.map((profile) => profile.id);
    const [prices, inSession] = await Promise.all([
      this.findPricesFrom(ids),
      this.consultationService.findLawyersInSession(ids),
    ]);
    return {
      items: items.map((profile) => {
        this.userService.withAvatarUrl(profile.user);
        return withBusy(
          toDirectoryItem(profile, prices.get(profile.id) ?? null),
          inSession.has(profile.id),
        );
      }),
      meta,
    };
  }

  // The provinces visible lawyers practise in, for the search filter —
  // province is free text on the profile, so the list is what's in use.
  async findProvinces(): Promise<{ province: string; count: number }[]> {
    const rows: { province: string; count: string }[] =
      await this.profileRepository
        .createQueryBuilder('profile')
        .innerJoin('profile.user', 'user')
        .select('profile.province', 'province')
        .addSelect('COUNT(*)', 'count')
        .where(VISIBLE, { approved: VerificationStatus.APPROVED })
        .andWhere('profile.province IS NOT NULL')
        .groupBy('profile.province')
        .orderBy('COUNT(*)', 'DESC')
        .addOrderBy('profile.province', 'ASC')
        .getRawMany();
    return rows.map((row) => ({
      province: row.province,
      count: Number(row.count),
    }));
  }

  async findProfile(slug: string): Promise<LawyerPublicProfile> {
    return this.toPublic(await this.findVisibleProfile(slug, true));
  }

  // The lawyer's own page exactly as users would see it ("view as a
  // client"), whatever the verification status, so a draft can be
  // checked before it is submitted.
  async findOwnPreview(userId: number): Promise<LawyerPreview> {
    const profile = await withDetails(
      this.profileRepository
        .createQueryBuilder('profile')
        .innerJoinAndSelect('profile.user', 'user')
        .where('profile.userId = :userId', { userId }),
    ).getOne();
    if (!profile) {
      throw new NotFoundException(t('lawyer.profileNotFound'));
    }
    return {
      ...(await this.toPublic(profile)),
      isListed: profile.verificationStatus === VerificationStatus.APPROVED,
    };
  }

  async findReviews(
    slug: string,
    query: QueryReviewsDto,
  ): Promise<{ items: PublicReview[]; meta: PageMetaDto }> {
    const profile = await this.findVisibleProfile(slug, false);
    return this.reviewService.findVisibleByLawyer(profile.id, query);
  }

  async findAvailability(slug: string): Promise<LawyerAvailabilityResponse> {
    const profile = await this.findVisibleProfile(slug, false);
    return this.buildAvailability(profile.id);
  }

  // The booking panel of findOwnPreview.
  async findOwnAvailability(
    userId: number,
  ): Promise<LawyerAvailabilityResponse> {
    const profile = await this.profileRepository.findOneBy({ userId });
    if (!profile) {
      throw new NotFoundException(t('lawyer.profileNotFound'));
    }
    return this.buildAvailability(profile.id);
  }

  private async buildAvailability(
    lawyerProfileId: number,
  ): Promise<LawyerAvailabilityResponse> {
    const settings = await this.platformSettingsService.get();
    const from = new Date();
    const to = new Date(
      from.getTime() + settings.scheduleHorizonDays * 86_400_000,
    );

    const windows = await this.availabilityRepository.find({
      select: { startAt: true, endAt: true },
      where: {
        lawyerProfileId,
        isHidden: false,
        startAt: LessThan(to),
        endAt: MoreThan(from),
      },
      order: { startAt: 'ASC' },
    });
    const busy = await this.consultationService.findBusyRanges(
      lawyerProfileId,
      from,
      to,
    );

    return {
      from,
      to,
      // Clipped to the horizon, so the client never offers a time the
      // booking step would refuse.
      windows: windows.map((window) => ({
        startAt: window.startAt < from ? from : window.startAt,
        endAt: window.endAt > to ? to : window.endAt,
      })),
      busy,
      rules: {
        slotStepMinutes: settings.slotStepMinutes,
        scheduleHorizonDays: settings.scheduleHorizonDays,
        requestResponseHours: settings.requestResponseHours,
        instantResponseSeconds: settings.instantResponseSeconds,
        cancelCutoffMinutes: settings.cancelCutoffMinutes,
      },
    };
  }

  private async toPublic(profile: LawyerProfile): Promise<LawyerPublicProfile> {
    const [ratingBreakdown, commentedReviewCount, inSession] =
      await Promise.all([
        this.reviewService.getRatingBreakdown(profile.id),
        this.reviewService.countWithComment(profile.id),
        this.consultationService.findLawyersInSession([profile.id]),
      ]);
    this.userService.withAvatarUrl(profile.user);
    return withBusy(
      toPublicProfile(profile, ratingBreakdown, commentedReviewCount),
      inSession.has(profile.id),
    );
  }

  // Cheapest active service per profile, for the cards.
  private async findPricesFrom(
    profileIds: number[],
  ): Promise<Map<number, number>> {
    if (profileIds.length === 0) return new Map();
    const rows: { lawyerProfileId: number; price: string }[] =
      await this.serviceRepository
        .createQueryBuilder('service')
        .select('service.lawyerProfileId', 'lawyerProfileId')
        .addSelect('MIN(service.price)', 'price')
        .where('service.lawyerProfileId IN (:...profileIds)', { profileIds })
        .andWhere('service.isActive = true')
        .groupBy('service.lawyerProfileId')
        .getRawMany();
    return new Map(rows.map((row) => [row.lawyerProfileId, Number(row.price)]));
  }

  // Same visibility rule as the list: an unapproved or locked lawyer is a
  // 404, not a 403, so the page doesn't reveal that the profile exists.
  private async findVisibleProfile(
    slug: string,
    detailed: boolean,
  ): Promise<LawyerProfile> {
    const qb = this.profileRepository
      .createQueryBuilder('profile')
      .innerJoinAndSelect('profile.user', 'user')
      .where('profile.slug = :slug', { slug })
      .andWhere(VISIBLE, { approved: VerificationStatus.APPROVED });
    const profile = await (detailed ? withDetails(qb) : qb).getOne();
    if (!profile) {
      throw new NotFoundException(t('lawyer.profileNotFound'));
    }
    return profile;
  }
}

// What toPublicProfile reads: practice areas, the approved (active)
// experiences and the active services with their practice area.
function withDetails(
  qb: SelectQueryBuilder<LawyerProfile>,
): SelectQueryBuilder<LawyerProfile> {
  return qb
    .leftJoinAndSelect('profile.practiceAreas', 'practiceArea')
    .leftJoinAndSelect(
      'profile.experiences',
      'experience',
      "experience.status = 'active'",
    )
    .leftJoinAndSelect('profile.services', 'service', 'service.isActive = true')
    .leftJoinAndSelect('service.practiceArea', 'servicePracticeArea');
}

// Ties fall back to the rating order, then the id, so pages never shift.
// The price sort orders by a selected subquery alias: TypeORM's paginated
// query with joins can't order by a raw expression, and an unquoted
// lowercase alias is the form both of its queries accept.
function applySort(
  qb: SelectQueryBuilder<LawyerProfile>,
  sort: LawyerDirectorySort,
) {
  switch (sort) {
    case LawyerDirectorySort.PRICE_ASC:
    case LawyerDirectorySort.PRICE_DESC:
      qb.addSelect(
        (sub) =>
          sub
            .select('MIN(s.price)')
            .from(LawyerService, 's')
            .where('s.lawyerProfileId = profile.id')
            .andWhere('s.isActive = true'),
        'price_from',
      ).orderBy(
        'price_from',
        sort === LawyerDirectorySort.PRICE_ASC ? 'ASC' : 'DESC',
        'NULLS LAST',
      );
      break;
    case LawyerDirectorySort.REVIEWS:
      qb.orderBy('profile.reviewCount', 'DESC');
      break;
    case LawyerDirectorySort.EXPERIENCE:
      qb.orderBy('profile.yearsOfExperience', 'DESC', 'NULLS LAST');
      break;
    case LawyerDirectorySort.RATING:
      break;
  }
  qb.addOrderBy('profile.avgRating', 'DESC')
    .addOrderBy('profile.reviewCount', 'DESC')
    .addOrderBy('profile.yearsOfExperience', 'DESC', 'NULLS LAST')
    .addOrderBy('profile.id', 'ASC');
}

// Busy wins over what is stored while a consultation is in progress, but
// not over offline: a lawyer whose tabs are all closed can't be reached
// either way (LawyerPresenceService.statusOf, for one profile).
function withBusy<T extends { availabilityStatus: AvailabilityStatus }>(
  item: T,
  inSession: boolean,
): T {
  return inSession && item.availabilityStatus !== AvailabilityStatus.OFFLINE
    ? { ...item, availabilityStatus: AvailabilityStatus.BUSY }
    : item;
}
