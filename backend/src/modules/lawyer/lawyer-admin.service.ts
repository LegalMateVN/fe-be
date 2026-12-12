import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { PageMetaDto, paginate } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { UserService } from '../user/user.service';
import { QueryLawyerAdminDto } from './dto/lawyer-admin.dto';
import { LawyerProfile } from './entities/lawyer-profile.entity';
import { LawyerVerificationRequest } from './entities/lawyer-verification-request.entity';
import {
  VerificationRequestStatus,
  VerificationRequestType,
  VerificationStatus,
} from './enums/lawyer.enums';
import { newLawyerFeeAtApproval } from './lawyer-fee.rules';
import { toAdminDetail, toAdminListItem } from './lawyer.mapper';

export type LawyerAdminListItem = ReturnType<typeof toAdminListItem>;
export type LawyerAdminDetail = ReturnType<typeof toAdminDetail>;

type Decision =
  | { status: VerificationStatus.APPROVED }
  | { status: VerificationStatus.REJECTED; reason: string };

// The admin side of the verification flow (phase2-data-model.md §5). Locking
// an account stays on the existing Users.isActive toggle (UserController).
@Injectable()
export class LawyerAdminService {
  constructor(
    @InjectRepository(LawyerProfile)
    private readonly profileRepository: Repository<LawyerProfile>,
    @InjectRepository(LawyerVerificationRequest)
    private readonly requestRepository: Repository<LawyerVerificationRequest>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly userService: UserService,
    private readonly notificationService: NotificationService,
    private readonly platformSettingsService: PlatformSettingsService,
  ) {}

  async findAll(
    query: QueryLawyerAdminDto,
  ): Promise<{ items: LawyerAdminListItem[]; meta: PageMetaDto }> {
    const qb = this.profileRepository
      .createQueryBuilder('profile')
      .innerJoinAndSelect('profile.user', 'user')
      .leftJoinAndSelect('profile.practiceAreas', 'practiceArea');

    if (query.verificationStatus) {
      qb.andWhere('profile.verificationStatus = :status', {
        status: query.verificationStatus,
      });
    }
    if (query.pendingCredentialUpdate) {
      qb.andWhere(
        `EXISTS (SELECT 1 FROM "LawyerVerificationRequests" r WHERE r."lawyerProfileId" = profile.id AND r.type = :updateType AND r.status = :pendingStatus)`,
        {
          updateType: VerificationRequestType.UPDATE,
          pendingStatus: VerificationRequestStatus.PENDING,
        },
      );
    }
    if (query.search?.trim()) {
      qb.andWhere(
        '(unaccent(LOWER(user.name)) LIKE unaccent(LOWER(:search)) OR LOWER(user.email) LIKE LOWER(:search) OR LOWER(profile.licenseNumber) LIKE LOWER(:search))',
        { search: `%${query.search.trim()}%` },
      );
    }
    // The review queue is worked oldest-first; every other view shows the
    // newest registrations first.
    if (query.verificationStatus === VerificationStatus.PENDING) {
      qb.orderBy('profile.submittedAt', 'ASC');
    } else {
      qb.orderBy('profile.createdAt', 'DESC');
    }
    qb.addOrderBy('profile.id', 'DESC');

    const { items, meta } = await paginate(qb, query);
    const pendingUpdates =
      items.length === 0
        ? []
        : await this.requestRepository.find({
            select: { lawyerProfileId: true },
            where: {
              lawyerProfileId: In(items.map((profile) => profile.id)),
              type: VerificationRequestType.UPDATE,
              status: VerificationRequestStatus.PENDING,
            },
          });
    const withPendingUpdate = new Set(
      pendingUpdates.map((request) => request.lawyerProfileId),
    );
    return {
      items: items.map((profile) => {
        this.userService.withAvatarUrl(profile.user);
        return toAdminListItem(profile, withPendingUpdate.has(profile.id));
      }),
      meta,
    };
  }

  // Everything waiting on an admin: first-time reviews and credential
  // updates. Joining the user leaves out deleted accounts, like findAll.
  async countPending(): Promise<number> {
    const [profiles, updates] = await Promise.all([
      this.profileRepository
        .createQueryBuilder('profile')
        .innerJoin('profile.user', 'user')
        .where('profile.verificationStatus = :status', {
          status: VerificationStatus.PENDING,
        })
        .getCount(),
      this.requestRepository
        .createQueryBuilder('request')
        .innerJoin('request.lawyerProfile', 'profile')
        .innerJoin('profile.user', 'user')
        .where('request.type = :type AND request.status = :status', {
          type: VerificationRequestType.UPDATE,
          status: VerificationRequestStatus.PENDING,
        })
        .getCount(),
    ]);
    return profiles + updates;
  }

  async findOne(profileId: number): Promise<LawyerAdminDetail> {
    const profile = await this.profileRepository.findOne({
      where: { id: profileId },
      relations: {
        user: true,
        practiceAreas: true,
        experiences: true,
        documents: true,
        verificationRequests: {
          reviewedBy: true,
          proposedDocuments: true,
          supersededDocuments: true,
          proposedExperiences: true,
          supersededExperiences: true,
        },
      },
      order: { practiceAreas: { sortOrder: 'ASC' }, documents: { id: 'ASC' } },
    });
    // A deleted account's user doesn't load (see User.deletedAt) — its
    // profile is managed from the deleted users list until it is restored.
    if (!profile?.user) {
      throw new NotFoundException(t('lawyer.profileNotFound'));
    }
    this.userService.withAvatarUrl(profile.user);
    return toAdminDetail(profile);
  }

  approve(profileId: number, adminId: number): Promise<LawyerAdminDetail> {
    return this.decide(profileId, adminId, {
      status: VerificationStatus.APPROVED,
    });
  }

  reject(
    profileId: number,
    adminId: number,
    reason: string,
  ): Promise<LawyerAdminDetail> {
    return this.decide(profileId, adminId, {
      status: VerificationStatus.REJECTED,
      reason,
    });
  }

  // pending → approved/rejected. The profile, its pending request and the
  // lawyer's notification change in one transaction, and the status change
  // only applies if the profile is still pending — two admins deciding at
  // the same time can't both win.
  private async decide(
    profileId: number,
    adminId: number,
    decision: Decision,
  ): Promise<LawyerAdminDetail> {
    const approved = decision.status === VerificationStatus.APPROVED;
    const reason = approved ? null : decision.reason;
    const newLawyerFee = approved
      ? newLawyerFeeAtApproval(
          await this.platformSettingsService.get(),
          new Date(),
        )
      : null;

    await this.dataSource.transaction(async (manager) => {
      const result = await manager
        .createQueryBuilder()
        .update(LawyerProfile)
        .set({
          verificationStatus: decision.status,
          rejectionReason: reason,
          ...(approved ? { approvedAt: () => 'now()' } : {}),
        })
        .where('id = :id', { id: profileId })
        .andWhere('"verificationStatus" = :pending', {
          pending: VerificationStatus.PENDING,
        })
        .returning(['userId'])
        .execute();
      if (result.affected !== 1) {
        await this.throwNotReviewable(profileId, manager);
      }
      const { userId } = (result.raw as { userId: number }[])[0];

      // The new-lawyer fee (accountant-voucher.md § B8 L1), only on a
      // first approval: a profile that already had its days keeps them.
      // The welcome notice goes out from NewLawyerFeeNoticeService.
      if (newLawyerFee) {
        await manager
          .createQueryBuilder()
          .update(LawyerProfile)
          .set({
            newLawyerFeePercent: newLawyerFee.newLawyerFeePercent,
            newLawyerFeeEndsAt: newLawyerFee.newLawyerFeeEndsAt,
            ...(newLawyerFee.endingNoticeNeeded
              ? {}
              : { newLawyerFeeEndingSentAt: () => 'now()' }),
          })
          .where('id = :id', { id: profileId })
          .andWhere('"newLawyerFeeEndsAt" IS NULL')
          .execute();
      }

      await manager.getRepository(LawyerVerificationRequest).update(
        {
          lawyerProfileId: profileId,
          type: VerificationRequestType.INITIAL,
          status: VerificationRequestStatus.PENDING,
        },
        {
          status: approved
            ? VerificationRequestStatus.APPROVED
            : VerificationRequestStatus.REJECTED,
          reason,
          reviewedById: adminId,
          reviewedAt: new Date(),
        },
      );
      await this.notificationService.create(
        userId,
        approved
          ? NotificationType.VERIFICATION_APPROVED
          : NotificationType.VERIFICATION_REJECTED,
        approved ? {} : { reason },
        manager,
      );
    });
    return this.findOne(profileId);
  }

  private async throwNotReviewable(
    profileId: number,
    manager: EntityManager,
  ): Promise<never> {
    const exists = await manager
      .getRepository(LawyerProfile)
      .existsBy({ id: profileId });
    if (!exists) {
      throw new NotFoundException(t('lawyer.profileNotFound'));
    }
    throw new ConflictException(t('lawyer.notPendingReview'));
  }
}
