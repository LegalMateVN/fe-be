import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PageMetaDto, paginate } from 'src/common/pagination';
import { Repository } from 'typeorm';
import { UserService } from '../user/user.service';
import { QueryLawyerDirectoryDto } from './dto/lawyer-directory.dto';
import { LawyerProfile } from './entities/lawyer-profile.entity';
import { VerificationStatus } from './enums/lawyer.enums';
import { toDirectoryItem } from './lawyer.mapper';

export type LawyerDirectoryItem = ReturnType<typeof toDirectoryItem>;

// The public lawyer list (home page now, the step 3 search page later).
// Only approved profiles of active accounts are ever visible to users.
@Injectable()
export class LawyerDirectoryService {
  constructor(
    @InjectRepository(LawyerProfile)
    private readonly profileRepository: Repository<LawyerProfile>,
    private readonly userService: UserService,
  ) {}

  async findAll(
    query: QueryLawyerDirectoryDto,
  ): Promise<{ items: LawyerDirectoryItem[]; meta: PageMetaDto }> {
    const qb = this.profileRepository
      .createQueryBuilder('profile')
      .innerJoinAndSelect('profile.user', 'user')
      .leftJoinAndSelect('profile.practiceAreas', 'practiceArea')
      .where('profile.verificationStatus = :approved', {
        approved: VerificationStatus.APPROVED,
      })
      .andWhere('user.isActive = true');

    // EXISTS instead of filtering the join, so a matching lawyer still
    // comes back with all of their practice areas.
    if (query.practiceArea?.trim()) {
      qb.andWhere(
        `EXISTS (SELECT 1 FROM "LawyerPracticeAreas" lpa INNER JOIN "PracticeAreas" pa ON pa.id = lpa."practiceAreaId" WHERE lpa."lawyerProfileId" = profile.id AND pa.slug = :areaSlug AND pa."isActive" = true)`,
        { areaSlug: query.practiceArea.trim() },
      );
    }

    qb.orderBy('profile.avgRating', 'DESC')
      .addOrderBy('profile.reviewCount', 'DESC')
      .addOrderBy('profile.yearsOfExperience', 'DESC', 'NULLS LAST')
      .addOrderBy('profile.id', 'ASC');

    const { items, meta } = await paginate(qb, query);
    return {
      items: items.map((profile) => {
        this.userService.withAvatarUrl(profile.user);
        return toDirectoryItem(profile);
      }),
      meta,
    };
  }
}
