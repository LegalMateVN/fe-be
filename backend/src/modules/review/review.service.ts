import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { PageMetaDto, Paginated, paginate } from 'src/common/pagination';
import { omitUndefined } from 'src/common/omit-undefined';
import { t } from 'src/i18n/messages';
import {
  DataSource,
  EntityManager,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { Consultation } from '../consultation/entities/consultation.entity';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { User } from '../user/entities/user.entity';
import {
  CreateReviewDto,
  QueryAdminReviewsDto,
  QueryReviewsDto,
  ReviewAnonymity,
  ReviewSort,
  ReviewVisibility,
  UpdateReviewDto,
} from './dto/review.dto';
import { Review } from './entities/review.entity';
import {
  AdminReview,
  ConsultationReview,
  toAdminReview,
  toConsultationReview,
  toPublicReview,
} from './review.mapper';
import { canReview } from './review.rules';
import { escapeLike } from 'src/common/escape-like';

export type PublicReview = ReturnType<typeof toPublicReview>;

// Count of visible reviews per star, keys 1..5 always present.
export type RatingBreakdown = Record<1 | 2 | 3 | 4 | 5, number>;

// Reviews of completed consultations (phase2-data-model.md §3.2): the
// client writes and edits theirs, admins hide abusive ones, the public
// profile lists the visible ones. LawyerProfiles.avgRating / reviewCount
// are recomputed from the visible rows in the same transaction as every
// change, with the profile row locked so two reviews of one lawyer landing
// together can't count from a stale total.
@Injectable()
export class ReviewService {
  private readonly logger = new Logger(ReviewService.name);

  constructor(
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly notificationService: NotificationService,
  ) {}

  // ── The client ─────────────────────────────────────────────────────────

  async create(
    clientId: number,
    slug: string,
    dto: CreateReviewDto,
  ): Promise<ConsultationReview> {
    return this.dataSource.transaction(async (manager) => {
      const consultation = await this.findClientConsultationOrThrow(
        manager,
        clientId,
        slug,
      );
      if (!canReview(consultation.status)) {
        throw new ConflictException(t('review.notCompleted'));
      }
      // One review per consultation (UNIQUE consultationId as well); the
      // lock below also serializes this check with a concurrent create.
      await this.lockProfile(manager, consultation.lawyerProfileId);
      if (await manager.existsBy(Review, { consultationId: consultation.id })) {
        throw new ConflictException(t('review.alreadyExists'));
      }

      const review = await manager.save(
        manager.create(Review, {
          consultationId: consultation.id,
          userId: clientId,
          lawyerProfileId: consultation.lawyerProfileId,
          rating: dto.rating,
          comment: dto.comment ?? null,
          isAnonymous: dto.isAnonymous ?? false,
        }),
      );
      await this.refreshLawyerRating(manager, consultation.lawyerProfileId);

      const client = await manager.findOneByOrFail(User, { id: clientId });
      await this.notificationService.create(
        consultation.lawyerProfile.userId,
        NotificationType.REVIEW_RECEIVED,
        {
          consultationSlug: consultation.slug,
          serviceName: consultation.serviceName,
          rating: review.rating,
          // Anonymity is about the public profile: the lawyer sees who
          // the client is on the consultation anyway.
          name: client.name,
        },
        manager,
      );
      this.logger.log(
        `User id=${clientId} reviewed consultation id=${consultation.id} (${review.rating}/5)`,
      );
      return toConsultationReview(review);
    });
  }

  // A hidden review stays hidden when edited.
  async update(
    clientId: number,
    slug: string,
    dto: UpdateReviewDto,
  ): Promise<ConsultationReview> {
    return this.dataSource.transaction(async (manager) => {
      const consultation = await this.findClientConsultationOrThrow(
        manager,
        clientId,
        slug,
      );
      await this.lockProfile(manager, consultation.lawyerProfileId);
      const review = await manager.findOneBy(Review, {
        consultationId: consultation.id,
      });
      if (!review) {
        throw new NotFoundException(t('review.notFound'));
      }
      const changes = omitUndefined(dto);
      // PartialType lets null through the DTO; these can't be cleared.
      if (changes.rating === null || changes.isAnonymous === null) {
        throw new BadRequestException(t('common.badRequest'));
      }
      const previous = { rating: review.rating, comment: review.comment };
      Object.assign(review, changes);
      await manager.save(review);
      await this.refreshLawyerRating(manager, consultation.lawyerProfileId);

      // The lawyer hears about what changes what others read, not about
      // the anonymous switch alone.
      if (
        review.rating !== previous.rating ||
        review.comment !== previous.comment
      ) {
        const client = await manager.findOneByOrFail(User, { id: clientId });
        await this.notificationService.create(
          consultation.lawyerProfile.userId,
          NotificationType.REVIEW_UPDATED,
          {
            consultationSlug: consultation.slug,
            serviceName: consultation.serviceName,
            rating: review.rating,
            previousRating: previous.rating,
            name: client.name,
          },
          manager,
        );
      }
      return toConsultationReview(review);
    });
  }

  // The review of a consultation, for its detail page (either side).
  async findForConsultation(
    consultationId: number,
  ): Promise<ConsultationReview | null> {
    const review = await this.reviewRepository.findOneBy({ consultationId });
    return review ? toConsultationReview(review) : null;
  }

  // ── Admins ─────────────────────────────────────────────────────────────

  async findAllForAdmin(
    query: QueryAdminReviewsDto,
  ): Promise<Paginated<AdminReview>> {
    const qb = applyListOptions(this.adminQuery(), query);
    if (query.visibility === ReviewVisibility.VISIBLE) {
      qb.andWhere('review.isHidden = false');
    } else if (query.visibility === ReviewVisibility.HIDDEN) {
      qb.andWhere('review.isHidden = true');
    }
    if (query.anonymity === ReviewAnonymity.ANONYMOUS) {
      qb.andWhere('review.isAnonymous = true');
    } else if (query.anonymity === ReviewAnonymity.NAMED) {
      qb.andWhere('review.isAnonymous = false');
    }
    const search = query.search?.trim();
    if (search) {
      qb.andWhere(
        `(unaccent(LOWER(reviewer.name)) LIKE unaccent(LOWER(:search))
          OR LOWER(reviewer.email) LIKE LOWER(:search)
          OR unaccent(LOWER(lawyerUser.name)) LIKE unaccent(LOWER(:search))
          OR LOWER(lawyerUser.email) LIKE LOWER(:search))`,
        { search: `%${search}%` },
      );
    }
    const { items, meta } = await paginate(qb, query);
    return { items: items.map(toAdminReview), meta };
  }

  async setHidden(
    reviewId: number,
    isHidden: boolean,
    adminId: number,
  ): Promise<AdminReview> {
    await this.dataSource.transaction(async (manager) => {
      const review = await manager.findOneBy(Review, { id: reviewId });
      if (!review) {
        throw new NotFoundException(t('review.notFound'));
      }
      await this.lockProfile(manager, review.lawyerProfileId);
      await manager.update(Review, reviewId, { isHidden });
      await this.refreshLawyerRating(manager, review.lawyerProfileId);
    });
    this.logger.log(
      `Admin id=${adminId} ${isHidden ? 'hid' : 'restored'} review id=${reviewId}`,
    );
    const review = await this.adminQuery()
      .where('review.id = :reviewId', { reviewId })
      .getOneOrFail();
    return toAdminReview(review);
  }

  // ── The public profile ─────────────────────────────────────────────────

  async findVisibleByLawyer(
    lawyerProfileId: number,
    query: QueryReviewsDto,
  ): Promise<{ items: PublicReview[]; meta: PageMetaDto }> {
    // withDeleted: a reviewer who later deleted their account still wrote
    // the review (and is still counted in reviewCount); the mapper shows it
    // as anonymous.
    const qb = applyListOptions(
      this.reviewRepository
        .createQueryBuilder('review')
        .withDeleted()
        .innerJoinAndSelect('review.user', 'user')
        .innerJoinAndSelect('review.consultation', 'consultation')
        .where('review.lawyerProfileId = :lawyerProfileId', { lawyerProfileId })
        .andWhere('review.isHidden = false'),
      query,
    );
    const { items, meta } = await paginate(qb, query);
    return { items: items.map(toPublicReview), meta };
  }

  // How many of the visible reviews have a comment: the count beside the
  // "with a comment" filter.
  countWithComment(lawyerProfileId: number): Promise<number> {
    return this.reviewRepository
      .createQueryBuilder('review')
      .where('review.lawyerProfileId = :lawyerProfileId', { lawyerProfileId })
      .andWhere('review.isHidden = false')
      .andWhere('review.comment IS NOT NULL')
      .getCount();
  }

  async getRatingBreakdown(lawyerProfileId: number): Promise<RatingBreakdown> {
    const rows: { rating: number; count: string }[] =
      await this.reviewRepository
        .createQueryBuilder('review')
        .select('review.rating', 'rating')
        .addSelect('COUNT(*)', 'count')
        .where('review.lawyerProfileId = :lawyerProfileId', { lawyerProfileId })
        .andWhere('review.isHidden = false')
        .groupBy('review.rating')
        .getRawMany();
    const breakdown: RatingBreakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const row of rows) {
      breakdown[row.rating as keyof RatingBreakdown] = Number(row.count);
    }
    return breakdown;
  }

  // ── Helpers ────────────────────────────────────────────────────────────

  private async findClientConsultationOrThrow(
    manager: EntityManager,
    clientId: number,
    slug: string,
  ): Promise<Consultation> {
    const consultation = await manager.findOne(Consultation, {
      where: { slug, userId: clientId },
      relations: { lawyerProfile: true },
      withDeleted: true,
    });
    if (!consultation) {
      throw new NotFoundException(t('consultation.notFound'));
    }
    return consultation;
  }

  private async lockProfile(
    manager: EntityManager,
    lawyerProfileId: number,
  ): Promise<void> {
    await manager
      .getRepository(LawyerProfile)
      .createQueryBuilder('profile')
      .setLock('pessimistic_write')
      .where('profile.id = :lawyerProfileId', { lawyerProfileId })
      .getOne();
  }

  // The denormalized totals the lawyer list sorts and filters by — the same
  // formula as the demo seed.
  private async refreshLawyerRating(
    manager: EntityManager,
    lawyerProfileId: number,
  ): Promise<void> {
    await manager.query(
      `UPDATE "LawyerProfiles" p SET
         "reviewCount" = (SELECT COUNT(*) FROM "Reviews" r WHERE r."lawyerProfileId" = p."id" AND NOT r."isHidden"),
         "avgRating" = COALESCE((SELECT ROUND(AVG(r."rating"), 2) FROM "Reviews" r WHERE r."lawyerProfileId" = p."id" AND NOT r."isHidden"), 0)
       WHERE p."id" = $1`,
      [lawyerProfileId],
    );
  }

  // withDeleted: reviewers and lawyers who deleted their account since.
  private adminQuery() {
    return this.reviewRepository
      .createQueryBuilder('review')
      .withDeleted()
      .innerJoinAndSelect('review.user', 'reviewer')
      .innerJoinAndSelect('review.consultation', 'consultation')
      .innerJoinAndSelect('review.lawyerProfile', 'lawyerProfile')
      .innerJoinAndSelect('lawyerProfile.user', 'lawyerUser');
  }
}

// Rating / comment filters and the order, shared by every review list. The
// id breaks ties so pages never repeat or skip a review.
function applyListOptions(
  qb: SelectQueryBuilder<Review>,
  query: QueryReviewsDto,
): SelectQueryBuilder<Review> {
  if (query.rating) {
    qb.andWhere('review.rating = :rating', { rating: query.rating });
  }
  if (query.withComment) {
    qb.andWhere('review.comment IS NOT NULL');
  }
  // As the name searches: "tan tam" finds "Tận tâm".
  if (query.q) {
    qb.andWhere(
      `unaccent(LOWER(review.comment)) LIKE unaccent(LOWER(:q)) ESCAPE '\\'`,
      { q: `%${escapeLike(query.q)}%` },
    );
  }
  switch (query.sort ?? ReviewSort.NEWEST) {
    case ReviewSort.HIGHEST:
      qb.orderBy('review.rating', 'DESC').addOrderBy(
        'review.createdAt',
        'DESC',
      );
      break;
    case ReviewSort.LOWEST:
      qb.orderBy('review.rating', 'ASC').addOrderBy('review.createdAt', 'DESC');
      break;
    default:
      qb.orderBy('review.createdAt', 'DESC');
  }
  return qb.addOrderBy('review.id', 'DESC');
}
