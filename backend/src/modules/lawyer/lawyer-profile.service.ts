import {
  BadRequestException,
  ConflictException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { ResponseData } from 'src/global/globalClass';
import { Role } from 'src/global/globalEnum';
import { t } from 'src/i18n/messages';
import { DataSource, Repository } from 'typeorm';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { PracticeAreaService } from '../practice-area/practice-area.service';
import type { RegisterUserDto } from '../auth/dto/registerUser.dto';
import { LEGAL_DOCUMENTS_VERSION } from '../legal/legal-documents';
import { User } from '../user/entities/user.entity';
import { UserService } from '../user/user.service';
import {
  CreateLawyerExperienceDto,
  UpdateLawyerExperienceDto,
} from './dto/lawyer-experience.dto';
import { UpdateLawyerProfileDto } from './dto/lawyer-profile.dto';
import { LawyerExperience } from './entities/lawyer-experience.entity';
import { LawyerProfile } from './entities/lawyer-profile.entity';
import {
  LawyerProfileSnapshot,
  LawyerVerificationRequest,
} from './entities/lawyer-verification-request.entity';
import {
  ExperienceType,
  LawyerExperienceStatus,
  VerificationStatus,
} from './enums/lawyer.enums';
import {
  activeDocuments,
  activeExperiences,
  isUniqueViolation,
  sortExperiences,
  toMyProfileResponse,
} from './lawyer.mapper';
import {
  canEditProfile,
  canEditSensitiveFields,
  canManageExperiences,
  canSubmitForReview,
  findMissingRequirements,
  needsWorkAddress,
  SENSITIVE_PROFILE_FIELDS,
} from './lawyer-verification.rules';

// Shared with LawyerCredentialUpdateService (it counts what the profile
// would have once its request is applied).
export const MAX_EXPERIENCES = 20;
export const LICENSE_NUMBER_INDEX = 'UQ_LawyerProfiles_licenseNumber';
export const ONE_OPEN_REQUEST_INDEX = 'UQ_LawyerVerificationRequests_one_open';

export type MyLawyerProfileResponse = ReturnType<typeof toMyProfileResponse>;

// The lawyer's own side of the verification flow: registration, editing
// the profile, and submitting it for review. The admin side is
// LawyerAdminService.
@Injectable()
export class LawyerProfileService {
  constructor(
    @InjectRepository(LawyerProfile)
    private readonly profileRepository: Repository<LawyerProfile>,
    @InjectRepository(LawyerExperience)
    private readonly experienceRepository: Repository<LawyerExperience>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly userService: UserService,
    private readonly practiceAreaService: PracticeAreaService,
    private readonly notificationService: NotificationService,
  ) {}

  // The Users row and its empty draft profile are created together, so a
  // lawyer account never exists without a profile.
  registerLawyer(dto: RegisterUserDto): Promise<User> {
    return this.dataSource.transaction(async (manager) => {
      const user = await this.userService.createWithRole(
        dto,
        Role.LAWYER,
        manager,
        LEGAL_DOCUMENTS_VERSION,
      );
      await manager.getRepository(LawyerProfile).insert({ userId: user.id });
      return user;
    });
  }

  async getMine(userId: number): Promise<MyLawyerProfileResponse> {
    const profile = await this.getFullProfileOrThrow(userId);
    return toMyProfileResponse(profile);
  }

  async updateMine(
    userId: number,
    dto: UpdateLawyerProfileDto,
  ): Promise<MyLawyerProfileResponse> {
    const profile = await this.getFullProfileOrThrow(userId);
    const status = profile.verificationStatus;

    if (!canEditProfile(status)) {
      throw new ConflictException(t('lawyer.profileLockedPending'));
    }
    const changesSensitiveField = SENSITIVE_PROFILE_FIELDS.some(
      (field) => dto[field] !== undefined && dto[field] !== profile[field],
    );
    if (changesSensitiveField && !canEditSensitiveFields(status)) {
      throw new ConflictException(t('lawyer.sensitiveFieldLocked'));
    }

    const fields = [
      'bio',
      'yearsOfExperience',
      'licenseNumber',
      'barAssociation',
      'lawFirm',
      'province',
    ] as const;
    for (const field of fields) {
      if (dto[field] !== undefined) {
        (profile[field] as unknown) = dto[field];
      }
    }
    if (dto.practiceAreaIds !== undefined) {
      profile.practiceAreas =
        await this.practiceAreaService.findActiveByIdsOrThrow(
          dto.practiceAreaIds,
        );
    }

    try {
      await this.profileRepository.save(profile);
    } catch (error) {
      if (isUniqueViolation(error, LICENSE_NUMBER_INDEX)) {
        throw new ConflictException(t('lawyer.licenseNumberInUse'));
      }
      throw error;
    }
    return this.getMine(userId);
  }

  async addExperience(
    userId: number,
    dto: CreateLawyerExperienceDto,
  ): Promise<MyLawyerProfileResponse> {
    const profile = await this.findExperienceEditableProfile(userId);
    const fields = toExperienceFields(dto);

    const count = await this.experienceRepository.countBy({
      lawyerProfileId: profile.id,
      status: LawyerExperienceStatus.ACTIVE,
    });
    if (count >= MAX_EXPERIENCES) {
      throw new BadRequestException(
        t('lawyer.experienceLimit', { max: MAX_EXPERIENCES }),
      );
    }

    await this.experienceRepository.insert({
      lawyerProfileId: profile.id,
      ...fields,
    });
    return this.getMine(userId);
  }

  async updateExperience(
    userId: number,
    experienceId: number,
    dto: UpdateLawyerExperienceDto,
  ): Promise<MyLawyerProfileResponse> {
    const profile = await this.findExperienceEditableProfile(userId);
    const experience = await this.findOwnExperience(profile.id, experienceId);

    // PartialType makes every field optional, which also lets null through;
    // title and organization are NOT NULL, so null means "invalid", not "clear".
    if (dto.title === null || dto.organization === null) {
      throw new BadRequestException(t('common.badRequest'));
    }
    Object.assign(
      experience,
      toExperienceFields({
        type: dto.type ?? experience.type,
        title: dto.title ?? experience.title,
        organization: dto.organization ?? experience.organization,
        address: dto.address !== undefined ? dto.address : experience.address,
        fromDate:
          dto.fromDate !== undefined ? dto.fromDate : experience.fromDate,
        toDate: dto.toDate !== undefined ? dto.toDate : experience.toDate,
      }),
    );

    await this.experienceRepository.save(experience);
    return this.getMine(userId);
  }

  async removeExperience(
    userId: number,
    experienceId: number,
  ): Promise<MyLawyerProfileResponse> {
    const profile = await this.findExperienceEditableProfile(userId);
    const experience = await this.findOwnExperience(profile.id, experienceId);
    await this.experienceRepository.remove(experience);
    return this.getMine(userId);
  }

  // draft/rejected → pending. Freezes a snapshot of what's submitted and
  // tells every admin. The status change is a conditional UPDATE, and the
  // one-pending-request unique index backs it up, so a double click can't
  // create two pending requests.
  async submitForReview(userId: number): Promise<MyLawyerProfileResponse> {
    const profile = await this.getFullProfileOrThrow(userId);

    if (!canSubmitForReview(profile.verificationStatus)) {
      throw new ConflictException(t('lawyer.cannotSubmit'));
    }
    const missing = findMissingRequirements({
      bio: profile.bio,
      yearsOfExperience: profile.yearsOfExperience,
      licenseNumber: profile.licenseNumber,
      barAssociation: profile.barAssociation,
      practiceAreaCount: profile.practiceAreas.length,
      documentTypes: activeDocuments(profile).map((document) => document.type),
    });
    if (missing.length > 0) {
      throw new BadRequestException(
        new ResponseData(
          { missingRequirements: missing },
          HttpStatus.BAD_REQUEST,
          'lawyer.profileIncomplete',
        ),
      );
    }

    try {
      await this.dataSource.transaction(async (manager) => {
        const result = await manager
          .createQueryBuilder()
          .update(LawyerProfile)
          .set({
            verificationStatus: VerificationStatus.PENDING,
            submittedAt: () => 'now()',
            rejectionReason: null,
          })
          .where('id = :id', { id: profile.id })
          .andWhere('"verificationStatus" IN (:...from)', {
            from: [VerificationStatus.DRAFT, VerificationStatus.REJECTED],
          })
          .execute();
        if (result.affected !== 1) {
          throw new ConflictException(t('lawyer.statusChanged'));
        }

        await manager.getRepository(LawyerVerificationRequest).insert({
          lawyerProfileId: profile.id,
          snapshot: buildSnapshot(profile),
        });
        await this.notificationService.notifyAdmins(
          NotificationType.LAWYER_VERIFICATION_SUBMITTED,
          { lawyerProfileId: profile.id, lawyerName: profile.user.name },
          manager,
        );
      });
    } catch (error) {
      if (isUniqueViolation(error, ONE_OPEN_REQUEST_INDEX)) {
        throw new ConflictException(t('lawyer.statusChanged'));
      }
      throw error;
    }
    return this.getMine(userId);
  }

  // Shared with LawyerDocumentService.
  async findProfileByUserIdOrThrow(userId: number): Promise<LawyerProfile> {
    const profile = await this.profileRepository.findOneBy({ userId });
    if (!profile) {
      throw new NotFoundException(t('lawyer.profileNotFound'));
    }
    return profile;
  }

  // Everything the lawyer's page and the credential update flow need. Shared
  // with LawyerCredentialUpdateService.
  async getFullProfileOrThrow(userId: number): Promise<LawyerProfile> {
    const profile = await this.profileRepository.findOne({
      where: { userId },
      relations: {
        user: true,
        practiceAreas: true,
        experiences: true,
        documents: true,
        verificationRequests: {
          proposedDocuments: true,
          supersededDocuments: true,
          proposedExperiences: true,
          supersededExperiences: true,
        },
      },
      order: { practiceAreas: { sortOrder: 'ASC' }, documents: { id: 'ASC' } },
    });
    if (!profile) {
      throw new NotFoundException(t('lawyer.profileNotFound'));
    }
    this.userService.withAvatarUrl(profile.user);
    return profile;
  }

  private async findExperienceEditableProfile(
    userId: number,
  ): Promise<LawyerProfile> {
    const profile = await this.findProfileByUserIdOrThrow(userId);
    if (!canEditProfile(profile.verificationStatus)) {
      throw new ConflictException(t('lawyer.profileLockedPending'));
    }
    if (!canManageExperiences(profile.verificationStatus)) {
      throw new ConflictException(t('lawyer.experiencesNeedUpdateRequest'));
    }
    return profile;
  }

  private async findOwnExperience(
    profileId: number,
    experienceId: number,
  ): Promise<LawyerExperience> {
    const experience = await this.experienceRepository.findOneBy({
      id: experienceId,
      lawyerProfileId: profileId,
      status: LawyerExperienceStatus.ACTIVE,
    });
    if (!experience) {
      throw new NotFoundException(t('lawyer.experienceNotFound'));
    }
    return experience;
  }
}

function assertDateRange(fromDate: string | null, toDate: string | null) {
  if (fromDate && toDate && toDate < fromDate) {
    throw new BadRequestException(t('lawyer.experienceDateRange'));
  }
}

// The columns of an entry from what the lawyer sent, checked: dates in
// order, and an address for a current workplace (education never has one).
// Shared with LawyerCredentialUpdateService for proposed entries.
export function toExperienceFields(dto: CreateLawyerExperienceDto) {
  const fromDate = dto.fromDate ?? null;
  const toDate = dto.toDate ?? null;
  assertDateRange(fromDate, toDate);
  const address =
    dto.type === ExperienceType.WORK ? (dto.address ?? null) : null;
  if (needsWorkAddress(dto.type, toDate) && !address) {
    throw new BadRequestException(t('lawyer.workAddressRequired'));
  }
  return {
    type: dto.type,
    title: dto.title,
    organization: dto.organization,
    address,
    fromDate,
    toDate,
  };
}

export function buildSnapshot(profile: LawyerProfile): LawyerProfileSnapshot {
  return {
    name: profile.user.name,
    email: profile.user.email,
    phone: profile.user.phone,
    bio: profile.bio,
    yearsOfExperience: profile.yearsOfExperience,
    licenseNumber: profile.licenseNumber,
    barAssociation: profile.barAssociation,
    lawFirm: profile.lawFirm,
    province: profile.province,
    practiceAreas: profile.practiceAreas.map(({ id, name }) => ({ id, name })),
    experiences: sortExperiences(activeExperiences(profile)).map(
      ({ type, title, organization, address, fromDate, toDate }) => ({
        type,
        title,
        organization,
        address,
        fromDate,
        toDate,
      }),
    ),
    documents: activeDocuments(profile).map(({ id, type, fileName }) => ({
      id,
      type,
      fileName,
    })),
  };
}
