import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Model } from 'mongoose';
import {
  DataSource,
  EntityManager,
  IsNull,
  LessThan,
  Not,
  Repository,
} from 'typeorm';
import { PasswordResetToken } from '../auth/entities/password-reset-token.entity';
import { ChatMessage } from '../chat-messages/schemas/chat-message.schema';
import { ChatSession } from '../chat-session/entities/chat-session.entity';
import { LawyerDocument } from '../lawyer/entities/lawyer-document.entity';
import { LawyerAvailability } from '../lawyer/entities/lawyer-availability.entity';
import { LawyerExperience } from '../lawyer/entities/lawyer-experience.entity';
import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { BankAccount } from '../withdrawal/entities/bank-account.entity';
import { WithdrawalCode } from '../withdrawal/entities/withdrawal-code.entity';
import { AccountDeletionCode } from '../user/entities/account-deletion-code.entity';
import { LawyerService } from '../lawyer/entities/lawyer-service.entity';
import { LawyerVerificationRequest } from '../lawyer/entities/lawyer-verification-request.entity';
import { AvailabilityStatus } from '../lawyer/enums/lawyer.enums';
import { KeycloakService } from '../keycloak/keycloak.service';
import { MinioService } from '../minio/minio.service';
import { Notification } from '../notification/entities/notification.entity';
import { RealtimeDevice } from '../realtime/entities/realtime-device.entity';
import { getDeletionGraceDays, getPurgeCutoff } from '../user/account-deletion';
import { User } from '../user/entities/user.entity';

// Purges accounts whose soft-delete grace period has passed (see
// UserService.softDelete). The Users and LawyerProfiles rows are kept but
// anonymized, so records that must outlive the account — consultations,
// reviews, wallet transactions (steps 4–5) — keep a valid foreign key and
// show up as a deleted account. Everything personal goes: the profile fields,
// chat history (Postgres sessions + Mongo messages), notifications, lawyer
// experience/documents/verification history/open hours, and the account's
// files in MinIO. The lawyer's services are kept but deactivated. The
// Keycloak user goes too (it holds the email and the password); Keycloak
// being down only delays that to the next run.
//
// When a step adds a table that references Users or LawyerProfiles, decide
// here whether its rows are personal (delete them in anonymize()) or a record
// to keep (leave them; the anonymized row still satisfies the foreign key).
@Injectable()
export class AccountPurgeService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AccountPurgeService.name);
  private isRunning = false;

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(ChatSession)
    private readonly sessionRepository: Repository<ChatSession>,
    @InjectRepository(LawyerDocument)
    private readonly documentRepository: Repository<LawyerDocument>,
    @InjectModel(ChatMessage.name)
    private readonly chatMessageModel: Model<ChatMessage>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly minioService: MinioService,
    private readonly keycloakService: KeycloakService,
    private readonly configService: ConfigService,
  ) {}

  // Also on startup, so a run missed while the server was down isn't
  // postponed by a whole day. Not awaited — it mustn't hold up the boot.
  onApplicationBootstrap(): void {
    void this.purgeExpiredAccounts();
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async purgeExpiredAccounts(): Promise<void> {
    // The startup run and the daily one can overlap on a slow purge.
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      const cutoff = getPurgeCutoff(
        new Date(),
        getDeletionGraceDays(this.configService),
      );
      const expired = await this.userRepository.find({
        select: { id: true, avatarObjectKey: true, deletedAt: true },
        where: { deletedAt: LessThan(cutoff), anonymizedAt: IsNull() },
        withDeleted: true,
      });
      for (const user of expired) {
        // One failed account mustn't stop the rest; it is retried next run.
        try {
          await this.purge(user, cutoff);
        } catch (error) {
          this.logger.error(`Failed to purge user id=${user.id}: ${error}`);
        }
      }
      await this.removeLeftoverKeycloakUsers();
    } catch (error) {
      this.logger.error(`Account purge run failed: ${error}`);
    } finally {
      this.isRunning = false;
    }
  }

  private async purge(user: User, cutoff: Date): Promise<void> {
    // Collected first: the transaction deletes the rows that point at them.
    // The account is blocked, so nothing new can be added meanwhile.
    const sessionIds = (
      await this.sessionRepository
        .createQueryBuilder('session')
        .select('session.id', 'id')
        .where('session.userId = :userId', { userId: user.id })
        .getRawMany<{ id: number }>()
    ).map((row) => row.id);
    const documentKeys = (
      await this.documentRepository
        .createQueryBuilder('document')
        .select('document.objectKey', 'objectKey')
        .innerJoin('document.lawyerProfile', 'profile')
        .where('profile.userId = :userId', { userId: user.id })
        .getRawMany<{ objectKey: string }>()
    ).map((row) => row.objectKey);
    const attachmentKeys =
      sessionIds.length === 0
        ? []
        : (
            await this.chatMessageModel
              .find(
                { sessionId: { $in: sessionIds }, attachments: { $ne: null } },
                { attachments: 1 },
              )
              .lean()
          ).flatMap((message) =>
            (message.attachments ?? []).map((file) => file.objectKey),
          );

    const anonymized = await this.dataSource.transaction((manager) =>
      this.anonymize(manager, user.id, cutoff),
    );
    if (!anonymized) return;

    // Postgres is the source of truth; leftovers past this point only waste
    // space, so failures are logged rather than retried.
    if (sessionIds.length > 0) {
      await this.chatMessageModel
        .deleteMany({ sessionId: { $in: sessionIds } })
        .catch((error) =>
          this.logger.warn(
            `Failed to delete chat messages of purged user id=${user.id}: ${error}`,
          ),
        );
    }
    const objectKeys = [
      ...(user.avatarObjectKey ? [user.avatarObjectKey] : []),
      ...documentKeys,
      ...attachmentKeys,
    ];
    for (const objectKey of objectKeys) {
      await this.minioService
        .removeObject(objectKey)
        .catch((error) =>
          this.logger.warn(`Failed to remove key=${objectKey}: ${error}`),
        );
    }

    this.logger.log(
      `Purged user id=${user.id}: ${sessionIds.length} chat session(s), ${objectKeys.length} file(s)`,
    );
  }

  // After the transaction, so a restore that won the race keeps its
  // Keycloak user. Until it is gone the row keeps the id, which is how the
  // next run finds what is left to remove.
  private async removeLeftoverKeycloakUsers(): Promise<void> {
    const leftovers = await this.userRepository.find({
      select: { id: true, keycloakId: true },
      where: { anonymizedAt: Not(IsNull()), keycloakId: Not(IsNull()) },
      withDeleted: true,
    });
    for (const user of leftovers) {
      try {
        await this.keycloakService.deleteUser(user.keycloakId!);
        await this.userRepository.update(user.id, { keycloakId: null });
      } catch (error) {
        this.logger.warn(
          `Failed to remove the Keycloak user of purged user id=${user.id}: ${error}`,
        );
      }
    }
  }

  // Returns false when the account no longer qualifies (restored by an admin
  // since the scan, or purged by another run) — then nothing is touched.
  private async anonymize(
    manager: EntityManager,
    userId: number,
    cutoff: Date,
  ): Promise<boolean> {
    const result = await manager
      .createQueryBuilder()
      .update(User)
      .set({
        // A blank name; the UI shows "deleted account" from anonymizedAt.
        name: '',
        // Frees the real address for a new sign-up while staying unique.
        // .invalid is a reserved TLD (RFC 2606), so nothing is ever sent.
        email: `deleted-${userId}@deleted.invalid`,
        phone: '',
        // Not a bcrypt hash, so no password can ever match it.
        password: '',
        dateOfBirth: null,
        avatarObjectKey: null,
        // The user's own words may name people or cases; the picked reason
        // stays for statistics.
        deletionNote: null,
        isActive: false,
        tokenWindowStart: null,
        tokensUsedInWindow: 0,
        anonymizedAt: () => 'CURRENT_TIMESTAMP',
      })
      .where(
        'id = :userId AND "deletedAt" < :cutoff AND "anonymizedAt" IS NULL',
        { userId, cutoff },
      )
      .execute();
    if (!result.affected) return false;

    // BankAccounts are personal data and go for good; the withdrawal
    // requests that used them stay (a financial record) and keep their own
    // bankSnapshot, which is why the pointer is ON DELETE SET NULL.
    //
    // RealtimeDevices are open browser tabs, nothing to keep. NOT here:
    // Conversations and the messages in them — the other side still needs
    // to read back what was advised, and it is the evidence in a dispute
    // (phase2-data-model.md §7).
    for (const entity of [
      ChatSession,
      Notification,
      PasswordResetToken,
      WithdrawalCode,
      AccountDeletionCode,
      BankAccount,
      RealtimeDevice,
    ]) {
      await manager
        .createQueryBuilder()
        .delete()
        .from(entity)
        .where('"userId" = :userId', { userId })
        .execute();
    }

    const profile = await manager.findOneBy(LawyerProfile, { userId });
    if (profile) {
      // Documents first: they reference the verification requests.
      for (const entity of [
        LawyerDocument,
        LawyerVerificationRequest,
        LawyerExperience,
        LawyerAvailability,
      ]) {
        await manager
          .createQueryBuilder()
          .delete()
          .from(entity)
          .where('"lawyerProfileId" = :profileId', { profileId: profile.id })
          .execute();
      }
      // Services stay (consultations point at them, ON DELETE RESTRICT) but
      // can no longer be booked.
      await manager.update(
        LawyerService,
        { lawyerProfileId: profile.id },
        { isActive: false },
      );
      // Kept: id/slug (consultations and reviews point at them), the rating
      // counters and the practice areas — statistics, not personal.
      await manager.update(LawyerProfile, profile.id, {
        bio: null,
        yearsOfExperience: null,
        licenseNumber: null,
        barAssociation: null,
        lawFirm: null,
        province: null,
        rejectionReason: null,
        isAcceptingRequests: false,
        availabilityStatus: AvailabilityStatus.OFFLINE,
        lastSeenAt: null,
      });
    }
    return true;
  }
}
