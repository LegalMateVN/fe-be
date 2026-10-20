import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PageMetaDto, PageOptionsDto, paginate } from 'src/common/pagination';
import { Repository } from 'typeorm';
import { Review } from './entities/review.entity';
import { toPublicReview } from './review.mapper';

export type PublicReview = ReturnType<typeof toPublicReview>;

// Count of visible reviews per star, keys 1..5 always present.
export type RatingBreakdown = Record<1 | 2 | 3 | 4 | 5, number>;

// Read side only for now (the public lawyer profile). Writing a review —
// and keeping LawyerProfiles.avgRating / reviewCount in step — comes with
// the review step.
@Injectable()
export class ReviewService {
  constructor(
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,
  ) {}

  async findVisibleByLawyer(
    lawyerProfileId: number,
    pageOptions: PageOptionsDto,
  ): Promise<{ items: PublicReview[]; meta: PageMetaDto }> {
    // withDeleted: a reviewer who later deleted their account still wrote
    // the review (and is still counted in reviewCount); the mapper shows it
    // as anonymous.
    const qb = this.reviewRepository
      .createQueryBuilder('review')
      .withDeleted()
      .innerJoinAndSelect('review.user', 'user')
      .innerJoinAndSelect('review.consultation', 'consultation')
      .where('review.lawyerProfileId = :lawyerProfileId', { lawyerProfileId })
      .andWhere('review.isHidden = false')
      .orderBy('review.createdAt', 'DESC')
      .addOrderBy('review.id', 'DESC');
    const { items, meta } = await paginate(qb, pageOptions);
    return { items: items.map(toPublicReview), meta };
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
}
