import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PageMetaDto, PageOptionsDto, paginate } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import { LessThan, MoreThan, Repository } from 'typeorm';
import {
  ConsultationService,
  TimeRange,
} from '../consultation/consultation.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { PublicReview, ReviewService } from '../review/review.service';
import { UserService } from '../user/user.service';
import { QueryLawyerDirectoryDto } from './dto/lawyer-directory.dto';
import { LawyerAvailability } from './entities/lawyer-availability.entity';
import { LawyerProfile } from './entities/lawyer-profile.entity';
import { VerificationStatus } from './enums/lawyer.enums';
import { toDirectoryItem, toPublicProfile } from './lawyer.mapper';

export type LawyerDirectoryItem = ReturnType<typeof toDirectoryItem>;
export type LawyerPublicProfile = ReturnType<typeof toPublicProfile>;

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

// The public lawyer list and profile pages. Only approved profiles of
// active accounts are ever visible to users.
@Injectable()
export class LawyerDirectoryService {
  constructor(
    @InjectRepository(LawyerProfile)
    private readonly profileRepository: Repository<LawyerProfile>,
    @InjectRepository(LawyerAvailability)
    private readonly availabilityRepository: Repository<LawyerAvailability>,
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

  async findProfile(slug: string): Promise<LawyerPublicProfile> {
    const profile = await this.findVisibleProfile(slug, true);
    const ratingBreakdown = await this.reviewService.getRatingBreakdown(
      profile.id,
    );
    this.userService.withAvatarUrl(profile.user);
    return toPublicProfile(profile, ratingBreakdown);
  }

  async findReviews(
    slug: string,
    pageOptions: PageOptionsDto,
  ): Promise<{ items: PublicReview[]; meta: PageMetaDto }> {
    const profile = await this.findVisibleProfile(slug, false);
    return this.reviewService.findVisibleByLawyer(profile.id, pageOptions);
  }

  async findAvailability(slug: string): Promise<LawyerAvailabilityResponse> {
    const profile = await this.findVisibleProfile(slug, false);
    const settings = await this.platformSettingsService.get();
    const from = new Date();
    const to = new Date(
      from.getTime() + settings.scheduleHorizonDays * 86_400_000,
    );

    const windows = await this.availabilityRepository.find({
      select: { startAt: true, endAt: true },
      where: {
        lawyerProfileId: profile.id,
        isHidden: false,
        startAt: LessThan(to),
        endAt: MoreThan(from),
      },
      order: { startAt: 'ASC' },
    });
    const busy = await this.consultationService.findBusyRanges(
      profile.id,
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

  // Same visibility rule as the list: an unapproved or locked lawyer is a
  // 404, not a 403, so the page doesn't reveal that the profile exists.
  private async findVisibleProfile(
    slug: string,
    withDetails: boolean,
  ): Promise<LawyerProfile> {
    const qb = this.profileRepository
      .createQueryBuilder('profile')
      .innerJoinAndSelect('profile.user', 'user')
      .where('profile.slug = :slug', { slug })
      .andWhere('profile.verificationStatus = :approved', {
        approved: VerificationStatus.APPROVED,
      })
      .andWhere('user.isActive = true');
    if (withDetails) {
      qb.leftJoinAndSelect('profile.practiceAreas', 'practiceArea')
        .leftJoinAndSelect('profile.experiences', 'experience')
        .leftJoinAndSelect(
          'profile.services',
          'service',
          'service.isActive = true',
        )
        .leftJoinAndSelect('service.practiceArea', 'servicePracticeArea');
    }
    const profile = await qb.getOne();
    if (!profile) {
      throw new NotFoundException(t('lawyer.profileNotFound'));
    }
    return profile;
  }
}
