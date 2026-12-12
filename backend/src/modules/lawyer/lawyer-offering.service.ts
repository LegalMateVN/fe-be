import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { omitUndefined } from 'src/common/omit-undefined';
import { getCurrentLocale } from 'src/i18n/locale-context';
import { t } from 'src/i18n/messages';
import { Repository } from 'typeorm';
import { PlatformSetting } from '../platform-settings/entities/platform-setting.entity';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import {
  CreateLawyerServiceDto,
  UpdateLawyerServiceDto,
} from './dto/lawyer-service.dto';
import { LawyerProfile } from './entities/lawyer-profile.entity';
import { LawyerService } from './entities/lawyer-service.entity';
import { VerificationStatus } from './enums/lawyer.enums';
import {
  isForeignKeyViolation,
  toMyService,
  toPracticeAreaResponse,
} from './lawyer.mapper';
import {
  findServiceViolation,
  MAX_SERVICES,
  ServiceViolation,
} from './lawyer-schedule.rules';
import {
  ActiveNewLawyerFee,
  activeNewLawyerFee,
  usableFeePromotions,
} from './lawyer-fee.rules';
import { FeePromotionService } from '../fee-promotion/fee-promotion.service';
import {
  FeePromotionOfferResponse,
  toFeePromotionOfferResponse,
} from '../fee-promotion/fee-promotion.mapper';

export type MyLawyerService = ReturnType<typeof toMyService>;

// The standard fee, and what lowers it for this lawyer now
// (accountant-voucher.md § B8): the new-lawyer fee while it runs, and the
// fee programmes they are in that still lower it, lowest first. A client
// hiring them is charged the lowest of all.
export interface MyFeeResponse {
  platformFeePercent: number;
  newLawyerFee: ActiveNewLawyerFee | null;
  feePromotions: FeePromotionOfferResponse[];
}

export interface MyServicesResponse {
  services: MyLawyerService[];
  // The profile's practice areas: a service must belong to one of them.
  practiceAreas: ReturnType<typeof toPracticeAreaResponse>[];
  // The limits the form explains, and the fee the lawyer's earning is
  // shown after.
  rules: {
    slotStepMinutes: number;
    minServicePrice: number;
    maxServicePrice: number;
    platformFeePercent: number;
    // The new-lawyer fee while it runs (§ B8 L1), else null.
    newLawyerFee: ActiveNewLawyerFee | null;
    // Fee programmes that lower it now (§ B8 L2), lowest first.
    feePromotions: FeePromotionOfferResponse[];
  };
  // Users only see the services once the profile is approved; until then
  // GET lawyers/me/preview shows how they will look.
  isListed: boolean;
}

// Fields that can't be cleared: PartialType lets null through the DTO.
const REQUIRED_FIELDS = [
  'practiceAreaId',
  'name',
  'allowsCall',
  'durationMinutes',
  'price',
  'allowScheduled',
  'allowInstant',
  'isActive',
] as const;

// "Offering" = a LawyerServices row; the name keeps this class apart from
// the LawyerService entity. Consultations copy a service's name and price
// when booked (step 4), so editing one never touches past bookings.
@Injectable()
export class LawyerOfferingService {
  constructor(
    @InjectRepository(LawyerService)
    private readonly serviceRepository: Repository<LawyerService>,
    @InjectRepository(LawyerProfile)
    private readonly profileRepository: Repository<LawyerProfile>,
    private readonly platformSettingsService: PlatformSettingsService,
    private readonly feePromotionService: FeePromotionService,
  ) {}

  private async feePromotionsOf(
    lawyerProfileId: number,
    standardPercent: number,
    now: Date,
  ): Promise<FeePromotionOfferResponse[]> {
    const offers = await this.feePromotionService.offersFor(
      this.profileRepository.manager,
      lawyerProfileId,
      now,
    );
    return usableFeePromotions(offers, standardPercent, now).map(
      toFeePromotionOfferResponse,
    );
  }

  async findMine(userId: number): Promise<MyServicesResponse> {
    const profile = await this.findProfileOrThrow(userId);
    const [services, settings] = await Promise.all([
      this.serviceRepository.find({
        where: { lawyerProfileId: profile.id },
        relations: { practiceArea: true },
        order: { isActive: 'DESC', createdAt: 'ASC', id: 'ASC' },
      }),
      this.platformSettingsService.get(),
    ]);
    return {
      services: services.map(toMyService),
      practiceAreas: [...profile.practiceAreas]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map(toPracticeAreaResponse),
      rules: {
        slotStepMinutes: settings.slotStepMinutes,
        minServicePrice: settings.minServicePrice,
        maxServicePrice: settings.maxServicePrice,
        platformFeePercent: settings.platformFeePercent,
        newLawyerFee: activeNewLawyerFee(
          profile,
          settings.platformFeePercent,
          new Date(),
        ),
        feePromotions: await this.feePromotionsOf(
          profile.id,
          settings.platformFeePercent,
          new Date(),
        ),
      },
      isListed: profile.verificationStatus === VerificationStatus.APPROVED,
    };
  }

  async findMyFee(userId: number): Promise<MyFeeResponse> {
    const [profile, settings] = await Promise.all([
      this.profileRepository.findOne({ where: { userId } }),
      this.platformSettingsService.get(),
    ]);
    if (!profile) {
      throw new NotFoundException(t('lawyer.profileNotFound'));
    }
    return {
      platformFeePercent: settings.platformFeePercent,
      newLawyerFee: activeNewLawyerFee(
        profile,
        settings.platformFeePercent,
        new Date(),
      ),
      feePromotions: await this.feePromotionsOf(
        profile.id,
        settings.platformFeePercent,
        new Date(),
      ),
    };
  }

  async create(
    userId: number,
    dto: CreateLawyerServiceDto,
  ): Promise<MyServicesResponse> {
    const profile = await this.findProfileOrThrow(userId);
    const count = await this.serviceRepository.countBy({
      lawyerProfileId: profile.id,
    });
    if (count >= MAX_SERVICES) {
      throw new BadRequestException(
        t('lawyer.serviceLimit', { max: MAX_SERVICES }),
      );
    }
    assertOwnPracticeArea(profile, dto.practiceAreaId);

    const service = {
      lawyerProfileId: profile.id,
      practiceAreaId: dto.practiceAreaId,
      name: dto.name,
      description: dto.description ?? null,
      allowsCall: dto.allowsCall ?? false,
      durationMinutes: dto.durationMinutes,
      price: dto.price,
      allowScheduled: dto.allowScheduled ?? true,
      allowInstant: dto.allowInstant ?? false,
      isActive: true,
    };
    assertBookable(service, await this.platformSettingsService.get());

    await this.serviceRepository.insert(service);
    return this.findMine(userId);
  }

  async update(
    userId: number,
    serviceId: number,
    dto: UpdateLawyerServiceDto,
  ): Promise<MyServicesResponse> {
    const profile = await this.findProfileOrThrow(userId);
    const service = await this.findOwnServiceOrThrow(profile.id, serviceId);

    const changes = omitUndefined(dto);
    if (REQUIRED_FIELDS.some((field) => changes[field] === null)) {
      throw new BadRequestException(t('common.badRequest'));
    }
    if (
      changes.practiceAreaId !== undefined &&
      changes.practiceAreaId !== service.practiceAreaId
    ) {
      assertOwnPracticeArea(profile, changes.practiceAreaId);
    }

    Object.assign(service, changes);
    // Checked on the result, and only while it stays bookable — see
    // findServiceViolation.
    if (service.isActive) {
      assertBookable(service, await this.platformSettingsService.get());
    }
    await this.serviceRepository.save(service);
    return this.findMine(userId);
  }

  // Only a service nobody has booked yet: Consultations reference it with
  // ON DELETE RESTRICT, and the lawyer switches it off instead.
  async remove(userId: number, serviceId: number): Promise<MyServicesResponse> {
    const profile = await this.findProfileOrThrow(userId);
    const service = await this.findOwnServiceOrThrow(profile.id, serviceId);
    try {
      await this.serviceRepository.delete({ id: service.id });
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(t('lawyer.serviceInUse'));
      }
      throw error;
    }
    return this.findMine(userId);
  }

  private async findProfileOrThrow(userId: number): Promise<LawyerProfile> {
    const profile = await this.profileRepository.findOne({
      where: { userId },
      relations: { practiceAreas: true },
    });
    if (!profile) {
      throw new NotFoundException(t('lawyer.profileNotFound'));
    }
    return profile;
  }

  private async findOwnServiceOrThrow(
    profileId: number,
    serviceId: number,
  ): Promise<LawyerService> {
    const service = await this.serviceRepository.findOneBy({
      id: serviceId,
      lawyerProfileId: profileId,
    });
    if (!service) {
      throw new NotFoundException(t('lawyer.serviceNotFound'));
    }
    return service;
  }
}

function assertOwnPracticeArea(profile: LawyerProfile, practiceAreaId: number) {
  const area = profile.practiceAreas.find((item) => item.id === practiceAreaId);
  if (!area?.isActive) {
    throw new BadRequestException(t('lawyer.servicePracticeArea'));
  }
}

function assertBookable(
  service: Pick<
    LawyerService,
    'durationMinutes' | 'price' | 'allowScheduled' | 'allowInstant'
  >,
  settings: PlatformSetting,
) {
  const violation = findServiceViolation(service, settings);
  if (violation) {
    throw new BadRequestException(serviceViolationMessage(violation, settings));
  }
}

function serviceViolationMessage(
  violation: ServiceViolation,
  settings: PlatformSetting,
): string {
  switch (violation) {
    case 'notBookable':
      return t('lawyer.serviceNotBookable');
    case 'durationStep':
      return t('lawyer.serviceDurationStep', {
        step: settings.slotStepMinutes,
      });
    case 'priceRange':
      return t('lawyer.servicePriceRange', {
        min: formatVnd(settings.minServicePrice),
        max: formatVnd(settings.maxServicePrice),
      });
  }
}

function formatVnd(amount: number): string {
  return new Intl.NumberFormat(
    getCurrentLocale() === 'en' ? 'en-US' : 'vi-VN',
  ).format(amount);
}
