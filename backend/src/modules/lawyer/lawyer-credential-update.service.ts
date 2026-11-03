import {
  BadRequestException,
  ConflictException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { ResponseData } from 'src/global/globalClass';
import { t } from 'src/i18n/messages';
import { DataSource, EntityManager, In, Not, Repository } from 'typeorm';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { UpdateCredentialUpdateDto } from './dto/credential-update.dto';
import { CreateLawyerExperienceDto } from './dto/lawyer-experience.dto';
import { LawyerDocument } from './entities/lawyer-document.entity';
import { LawyerExperience } from './entities/lawyer-experience.entity';
import { LawyerProfile } from './entities/lawyer-profile.entity';
import {
  LawyerVerificationRequest,
  ProposedCredentialChanges,
} from './entities/lawyer-verification-request.entity';
import {
  LawyerDocumentStatus,
  LawyerDocumentType,
  LawyerExperienceStatus,
  VerificationRequestStatus,
  VerificationRequestType,
} from './enums/lawyer.enums';
import { LawyerDocumentService } from './lawyer-document.service';
import {
  buildSnapshot,
  LICENSE_NUMBER_INDEX,
  LawyerProfileService,
  MAX_EXPERIENCES,
  MyLawyerProfileResponse,
  ONE_OPEN_REQUEST_INDEX,
  toExperienceFields,
} from './lawyer-profile.service';
import {
  activeDocuments,
  activeExperiences,
  isUniqueViolation,
} from './lawyer.mapper';
import {
  canRequestCredentialUpdate,
  checkCredentialUpdate,
} from './lawyer-verification.rules';

const { DRAFT, PENDING, APPROVED, REJECTED, CANCELLED } =
  VerificationRequestStatus;

// An approved lawyer's request to change what the admin vouched for
// (license number, bar association, documents, education and work
// entries) — phase2-data-model.md §5. The live profile doesn't change until
// an admin approves; replaced documents and removed entries are then kept as
// superseded, not deleted.
//
// draft (lawyer edits) → pending (admin reviews) → approved / rejected;
// draft or pending → cancelled by the lawyer.
@Injectable()
export class LawyerCredentialUpdateService {
  constructor(
    @InjectRepository(LawyerVerificationRequest)
    private readonly requestRepository: Repository<LawyerVerificationRequest>,
    @InjectRepository(LawyerProfile)
    private readonly profileRepository: Repository<LawyerProfile>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly lawyerProfileService: LawyerProfileService,
    private readonly lawyerDocumentService: LawyerDocumentService,
    private readonly notificationService: NotificationService,
  ) {}

  // ---- Lawyer side ----

  async start(userId: number): Promise<MyLawyerProfileResponse> {
    const profile =
      await this.lawyerProfileService.getFullProfileOrThrow(userId);
    if (!canRequestCredentialUpdate(profile.verificationStatus)) {
      throw new ConflictException(t('lawyer.credentialUpdateNotAllowed'));
    }
    try {
      await this.requestRepository.insert({
        lawyerProfileId: profile.id,
        type: VerificationRequestType.UPDATE,
        status: DRAFT,
        snapshot: buildSnapshot(profile),
        proposedChanges: {
          licenseNumber: profile.licenseNumber,
          barAssociation: profile.barAssociation,
          supersedeDocumentIds: [],
          supersedeExperienceIds: [],
        },
      });
    } catch (error) {
      if (isUniqueViolation(error, ONE_OPEN_REQUEST_INDEX)) {
        throw new ConflictException(t('lawyer.credentialUpdateExists'));
      }
      throw error;
    }
    return this.lawyerProfileService.getMine(userId);
  }

  async updateDraft(
    userId: number,
    dto: UpdateCredentialUpdateDto,
  ): Promise<MyLawyerProfileResponse> {
    const { profile, request } = await this.findOpenRequest(userId, [DRAFT]);
    const changes: ProposedCredentialChanges = { ...request.proposedChanges! };

    if (dto.licenseNumber !== undefined)
      changes.licenseNumber = dto.licenseNumber;
    if (dto.barAssociation !== undefined) {
      changes.barAssociation = dto.barAssociation;
    }
    if (dto.supersedeDocumentIds !== undefined) {
      const activeIds = new Set(activeDocuments(profile).map((doc) => doc.id));
      if (!dto.supersedeDocumentIds.every((id) => activeIds.has(id))) {
        throw new BadRequestException(t('lawyer.documentNotFound'));
      }
      changes.supersedeDocumentIds = dto.supersedeDocumentIds;
    }
    if (dto.supersedeExperienceIds !== undefined) {
      const activeIds = new Set(
        activeExperiences(profile).map((item) => item.id),
      );
      if (!dto.supersedeExperienceIds.every((id) => activeIds.has(id))) {
        throw new BadRequestException(t('lawyer.experienceNotFound'));
      }
      changes.supersedeExperienceIds = dto.supersedeExperienceIds;
    }

    await this.requestRepository.update(
      { id: request.id, status: DRAFT },
      { proposedChanges: changes },
    );
    return this.lawyerProfileService.getMine(userId);
  }

  async uploadDocument(
    userId: number,
    type: LawyerDocumentType,
    file: Express.Multer.File | undefined,
  ): Promise<MyLawyerProfileResponse> {
    const { profile, request } = await this.findOpenRequest(userId, [DRAFT]);
    await this.lawyerDocumentService.uploadProposed(
      profile.id,
      request.id,
      type,
      file,
    );
    return this.lawyerProfileService.getMine(userId);
  }

  async removeDocument(
    userId: number,
    documentId: number,
  ): Promise<MyLawyerProfileResponse> {
    const { request } = await this.findOpenRequest(userId, [DRAFT]);
    await this.lawyerDocumentService.removeProposed(request.id, documentId);
    return this.lawyerProfileService.getMine(userId);
  }

  // A new education or work entry, shown on the profile once approved. An
  // edit is this plus removing the old entry (supersedeExperienceIds).
  async addExperience(
    userId: number,
    dto: CreateLawyerExperienceDto,
  ): Promise<MyLawyerProfileResponse> {
    const { profile, request } = await this.findOpenRequest(userId, [DRAFT]);
    const fields = toExperienceFields(dto);

    const removed = new Set(request.proposedChanges!.supersedeExperienceIds);
    const kept = activeExperiences(profile).filter(
      (item) => !removed.has(item.id),
    ).length;
    if (kept + request.proposedExperiences.length >= MAX_EXPERIENCES) {
      throw new BadRequestException(
        t('lawyer.experienceLimit', { max: MAX_EXPERIENCES }),
      );
    }

    await this.dataSource.getRepository(LawyerExperience).insert({
      lawyerProfileId: profile.id,
      ...fields,
      status: LawyerExperienceStatus.PENDING,
      proposedByRequestId: request.id,
    });
    return this.lawyerProfileService.getMine(userId);
  }

  async removeExperience(
    userId: number,
    experienceId: number,
  ): Promise<MyLawyerProfileResponse> {
    const { request } = await this.findOpenRequest(userId, [DRAFT]);
    const result = await this.dataSource
      .getRepository(LawyerExperience)
      .delete({
        id: experienceId,
        proposedByRequestId: request.id,
        status: LawyerExperienceStatus.PENDING,
      });
    if (result.affected !== 1) {
      throw new NotFoundException(t('lawyer.experienceNotFound'));
    }
    return this.lawyerProfileService.getMine(userId);
  }

  async submit(userId: number): Promise<MyLawyerProfileResponse> {
    const { profile, request } = await this.findOpenRequest(userId, [DRAFT]);
    const proposed = request.proposedChanges!;
    const check = checkCredentialUpdate({
      current: {
        licenseNumber: profile.licenseNumber,
        barAssociation: profile.barAssociation,
      },
      proposed,
      activeDocuments: activeDocuments(profile),
      supersedeDocumentIds: proposed.supersedeDocumentIds,
      newDocumentTypes: request.proposedDocuments.map((doc) => doc.type),
      activeExperienceIds: activeExperiences(profile).map((item) => item.id),
      supersedeExperienceIds: proposed.supersedeExperienceIds ?? [],
      newExperienceCount: request.proposedExperiences.length,
    });
    if (!check.hasChanges) {
      throw new BadRequestException(t('lawyer.credentialUpdateEmpty'));
    }
    if (check.missingRequirements.length > 0) {
      throw new BadRequestException(
        new ResponseData(
          { missingRequirements: check.missingRequirements },
          HttpStatus.BAD_REQUEST,
          'lawyer.credentialUpdateIncomplete',
        ),
      );
    }
    // Early feedback only — approve() is what the unique index guards.
    if (
      proposed.licenseNumber !== profile.licenseNumber &&
      (await this.profileRepository.existsBy({
        licenseNumber: proposed.licenseNumber!,
        id: Not(profile.id),
      }))
    ) {
      throw new ConflictException(t('lawyer.licenseNumberInUse'));
    }

    await this.dataSource.transaction(async (manager) => {
      const result = await manager
        .createQueryBuilder()
        .update(LawyerVerificationRequest)
        .set({
          status: PENDING,
          submittedAt: () => 'now()',
          snapshot: buildSnapshot(profile),
        })
        .where('id = :id AND status = :draft', { id: request.id, draft: DRAFT })
        .execute();
      if (result.affected !== 1) {
        throw new ConflictException(t('lawyer.statusChanged'));
      }
      await this.notificationService.notifyAdmins(
        NotificationType.LAWYER_CREDENTIAL_UPDATE_SUBMITTED,
        { lawyerProfileId: profile.id, lawyerName: profile.user.name },
        manager,
      );
    });
    return this.lawyerProfileService.getMine(userId);
  }

  // Withdraws a draft or a request the admin hasn't decided yet. Its
  // proposed documents were never part of the profile, so they're deleted.
  async cancel(userId: number): Promise<MyLawyerProfileResponse> {
    const { request } = await this.findOpenRequest(userId, [DRAFT, PENDING]);
    const objectKeys = await this.dataSource.transaction(async (manager) => {
      const result = await manager.update(
        LawyerVerificationRequest,
        { id: request.id, status: In([DRAFT, PENDING]) },
        { status: CANCELLED },
      );
      if (result.affected !== 1) {
        throw new ConflictException(t('lawyer.statusChanged'));
      }
      await this.deleteProposedExperiences(manager, request.id);
      return this.deleteProposedDocuments(manager, request.id);
    });
    await this.lawyerDocumentService.removeObjectsQuietly(objectKeys);
    return this.lawyerProfileService.getMine(userId);
  }

  // ---- Admin side ----

  // Applies the request: new license number / bar association, proposed
  // documents and entries become active, replaced documents and removed
  // entries become superseded (kept).
  async approve(profileId: number, adminId: number): Promise<void> {
    try {
      await this.dataSource.transaction(async (manager) => {
        const request = await this.closePendingRequest(
          manager,
          profileId,
          adminId,
          APPROVED,
          null,
        );
        const changes = request.proposedChanges!;

        const profile = await manager.findOneByOrFail(LawyerProfile, {
          id: profileId,
        });
        profile.licenseNumber = changes.licenseNumber;
        profile.barAssociation = changes.barAssociation;
        await manager.save(profile);

        if (changes.supersedeDocumentIds.length > 0) {
          await manager.update(
            LawyerDocument,
            {
              id: In(changes.supersedeDocumentIds),
              lawyerProfileId: profileId,
              status: LawyerDocumentStatus.ACTIVE,
            },
            {
              status: LawyerDocumentStatus.SUPERSEDED,
              supersededByRequestId: request.id,
              supersededAt: new Date(),
            },
          );
        }
        await manager.update(
          LawyerDocument,
          {
            proposedByRequestId: request.id,
            status: LawyerDocumentStatus.PENDING,
          },
          { status: LawyerDocumentStatus.ACTIVE },
        );

        const removedExperienceIds = changes.supersedeExperienceIds ?? [];
        if (removedExperienceIds.length > 0) {
          await manager.update(
            LawyerExperience,
            {
              id: In(removedExperienceIds),
              lawyerProfileId: profileId,
              status: LawyerExperienceStatus.ACTIVE,
            },
            {
              status: LawyerExperienceStatus.SUPERSEDED,
              supersededByRequestId: request.id,
              supersededAt: new Date(),
            },
          );
        }
        await manager.update(
          LawyerExperience,
          {
            proposedByRequestId: request.id,
            status: LawyerExperienceStatus.PENDING,
          },
          { status: LawyerExperienceStatus.ACTIVE },
        );

        await this.notificationService.create(
          profile.userId,
          NotificationType.CREDENTIAL_UPDATE_APPROVED,
          {},
          manager,
        );
      });
    } catch (error) {
      if (isUniqueViolation(error, LICENSE_NUMBER_INDEX)) {
        throw new ConflictException(t('lawyer.licenseNumberInUse'));
      }
      throw error;
    }
  }

  async reject(
    profileId: number,
    adminId: number,
    reason: string,
  ): Promise<void> {
    const objectKeys = await this.dataSource.transaction(async (manager) => {
      const request = await this.closePendingRequest(
        manager,
        profileId,
        adminId,
        REJECTED,
        reason,
      );
      await this.deleteProposedExperiences(manager, request.id);
      const keys = await this.deleteProposedDocuments(manager, request.id);
      const { userId } = await manager.findOneByOrFail(LawyerProfile, {
        id: profileId,
      });
      await this.notificationService.create(
        userId,
        NotificationType.CREDENTIAL_UPDATE_REJECTED,
        { reason },
        manager,
      );
      return keys;
    });
    await this.lawyerDocumentService.removeObjectsQuietly(objectKeys);
  }

  // pending → approved/rejected, only if still pending — two admins
  // deciding at once can't both win.
  private async closePendingRequest(
    manager: EntityManager,
    profileId: number,
    adminId: number,
    status: typeof APPROVED | typeof REJECTED,
    reason: string | null,
  ): Promise<LawyerVerificationRequest> {
    const result = await manager
      .createQueryBuilder()
      .update(LawyerVerificationRequest)
      .set({ status, reason, reviewedById: adminId, reviewedAt: () => 'now()' })
      .where('"lawyerProfileId" = :profileId', { profileId })
      .andWhere('type = :type', { type: VerificationRequestType.UPDATE })
      .andWhere('status = :pending', { pending: PENDING })
      .returning(['id', 'proposedChanges'])
      .execute();
    if (result.affected !== 1) {
      throw new ConflictException(t('lawyer.noPendingCredentialUpdate'));
    }
    return manager.create(
      LawyerVerificationRequest,
      (result.raw as Partial<LawyerVerificationRequest>[])[0],
    );
  }

  // Entries a rejected or withdrawn request proposed were never part of the
  // profile and have no files, so they simply go.
  private async deleteProposedExperiences(
    manager: EntityManager,
    requestId: number,
  ): Promise<void> {
    await manager.delete(LawyerExperience, {
      proposedByRequestId: requestId,
      status: LawyerExperienceStatus.PENDING,
    });
  }

  // Deletes the rows; returns the MinIO keys to remove after commit.
  private async deleteProposedDocuments(
    manager: EntityManager,
    requestId: number,
  ): Promise<string[]> {
    const documents = await manager.findBy(LawyerDocument, {
      proposedByRequestId: requestId,
      status: LawyerDocumentStatus.PENDING,
    });
    await manager.remove(documents);
    return documents.map((doc) => doc.objectKey);
  }

  private async findOpenRequest(
    userId: number,
    statuses: VerificationRequestStatus[],
  ): Promise<{ profile: LawyerProfile; request: LawyerVerificationRequest }> {
    const profile =
      await this.lawyerProfileService.getFullProfileOrThrow(userId);
    const request = profile.verificationRequests.find(
      (item) =>
        item.type === VerificationRequestType.UPDATE &&
        statuses.includes(item.status),
    );
    if (!request) {
      throw new NotFoundException(t('lawyer.credentialUpdateNotFound'));
    }
    return { profile, request };
  }
}
