import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { isStaffRole, Role, STAFF_ROLES } from 'src/global/globalEnum';
import { getCurrentLocale } from 'src/i18n/locale-context';
import { t } from 'src/i18n/messages';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { Paginated, paginate } from 'src/common/pagination';
import {
  KeycloakConflictError,
  KeycloakLoginError,
  KeycloakUnavailableError,
} from '../keycloak/keycloak.errors';
import {
  GOOGLE_IDP_ALIAS,
  KeycloakService,
} from '../keycloak/keycloak.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import {
  AuditAction,
  AuditTargetType,
} from '../audit-log/enums/audit-log.enums';
import { AVATAR_OBJECT_PREFIX, MinioService } from '../minio/minio.service';
import { getDeletionGraceDays, getPurgeDate } from './account-deletion';
import { ChangePasswordDto } from './dto/changePassword.dto';
import { WalletTransaction } from '../wallet/entities/wallet-transaction.entity';
import { Wallet } from '../wallet/entities/wallet.entity';
import { WalletTransactionType } from '../wallet/enums/wallet.enums';
import { WalletService } from '../wallet/wallet.service';
import {
  AccountDeletionCodeService,
  IssuedDeletionCode,
} from './account-deletion-code.service';
import { AccountDeletionCancellations } from './account-deletion.cancellations.service';
import { AccountDeletionGuard } from './account-deletion.guard.service';
import { DeleteAccountDto } from './dto/deleteAccount.dto';
import { CreateUserDto } from './dto/createUserRequest.dto';
import type { RegisterUserDto } from '../auth/dto/registerUser.dto';
import { LEGAL_DOCUMENTS_VERSION } from '../legal/legal-documents';
import { QueryUserDto, UserStatusFilter } from './dto/queryUser.dto';
import { UpdateProfileDto } from './dto/updateProfile.dto';
import { UpdateUserDto } from './dto/UpdateUserRequest.dto';
import { User } from './entities/user.entity';
import { DeletionReason } from './enums/deletion-reason.enum';
import { verifiedRedirectUri } from './sign-in-page';
import { SessionEndReason } from '../user-session/entities/user-session.entity';
import { UserSessionService } from '../user-session/user-session.service';

// How the account can sign in (keycloak-auth.md, "Đăng nhập bằng Google"):
// the account page shows the password form only when there is a password,
// and an account without one deletes itself with a mailed code instead.
export interface SignInMethods {
  password: boolean;
  google: boolean;
}

export type ChangePasswordResult =
  | { type: 'SUCCESS' }
  | { type: 'INVALID_CURRENT_PASSWORD' }
  | { type: 'NOT_FOUND' };

const AVATAR_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_FILE_SIZE = 3 * 1024 * 1024;

// Anti-abuse defaults for the token quota (see ensureWithinTokenQuota) —
// used when TOKEN_QUOTA_MAX_TOKENS/TOKEN_QUOTA_WINDOW_HOURS aren't set in
// env, so a missing/forgotten env var doesn't take the chat feature down.
// Deliberately generous (not a tight production number yet — see the
// analysis that led to picking this default): real measured usage on this
// app's own dev traffic hit ~150k tokens/user in a single 5-hour window,
// so a much tighter default would risk blocking legitimate heavy use.
// Tune via env once real production traffic is observed through
// DashboardService's token stats.
// A Keycloak user with an email no Users row has is left over from a sign-up
// that failed after Keycloak created it. Only one at least this old is
// replaced: a younger one may belong to a sign-up still in flight for the
// same email.
const ORPHAN_KEYCLOAK_USER_MIN_AGE_MS = 5 * 60 * 1000;

const DEFAULT_TOKEN_QUOTA_MAX_TOKENS = 2_000_000;
const DEFAULT_TOKEN_QUOTA_WINDOW_HOURS = 5;

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private readonly minioService: MinioService,
    private readonly configService: ConfigService,
    private readonly accountDeletionGuard: AccountDeletionGuard,
    private readonly cancellations: AccountDeletionCancellations,
    private readonly walletService: WalletService,
    private readonly keycloakService: KeycloakService,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly deletionCodes: AccountDeletionCodeService,
    private readonly userSessions: UserSessionService,
    private readonly auditLog: AuditLogService,
  ) {}

  // Attaches avatarUrl (built from avatarObjectKey) before returning a
  // user — see the comment on User.avatarUrl. Applied at EVERY point a
  // User is returned to a controller, not just avatar-related spots, so
  // this field is consistently present across every response containing
  // a User. Public — AuthService.login() needs to call it too (a logged-in
  // user comes from validateUser(), not through findOne()).
  //
  // Points at the Backend's domain (AvatarPublicController), no longer
  // directly at MinIO's domain/IP — self-hosted MinIO has no ready-made
  // public endpoint like AWS S3, see MinioService.signFileAccessToken. An
  // avatar is "not sensitive" (in the same spirit as the old comment on
  // AVATAR_OBJECT_PREFIX), so this public route doesn't need a
  // time-limited signed token like document/chat-attachment — the
  // objectKey right in the path is enough (a random, unguessable UUID).
  withAvatarUrl(user: User): User {
    user.avatarUrl = user.avatarObjectKey
      ? `${this.configService.getOrThrow<string>('BACKEND_PUBLIC_URL')}/${user.avatarObjectKey}`
      : null;
    return user;
  }

  async create(createUserDto: CreateUserDto): Promise<User> {
    return this.createWithRole(createUserDto, Role.USER);
  }

  // `manager` lets a caller create the user inside its own transaction —
  // LawyerProfileService.registerLawyer creates the Users row and its
  // LawyerProfiles row together.
  //
  // The password goes to Keycloak, never into this table, and the email
  // starts unverified (keycloak-auth.md): the caller sends the verification
  // email once its transaction has committed (sendVerificationEmail).
  //
  // `termsVersion`: the legal documents the person agreed to at sign-up
  // (RegisterUserDto); unset when an admin creates the account.
  async createWithRole(
    createUserDto: CreateUserDto,
    role: Role,
    manager?: EntityManager,
    termsVersion?: string,
  ): Promise<User> {
    this.logger.log(`Creating ${role} email=${createUserDto.email}`);
    const repository = manager?.getRepository(User) ?? this.userRepository;

    // withDeleted: a soft-deleted account still holds its email (the column
    // is unique) until the purge job removes it.
    const existingUser = await repository.findOne({
      where: { email: createUserDto.email },
      withDeleted: true,
    });

    if (existingUser) {
      throw new ConflictException(
        t(
          existingUser.deletedAt
            ? 'user.emailPendingDeletion'
            : 'user.emailInUse',
        ),
      );
    }

    const keycloakId = await this.createKeycloakUser(createUserDto);
    try {
      const savedUser = await repository.save(
        repository.create({
          email: createUserDto.email,
          name: createUserDto.name,
          phone: createUserDto.phone,
          dateOfBirth: createUserDto.dateOfBirth,
          password: null,
          keycloakId,
          role,
          termsAcceptedAt: termsVersion ? new Date() : null,
          termsVersion: termsVersion ?? null,
        }),
      );
      return this.withAvatarUrl(this.withoutPassword(savedUser));
    } catch (error) {
      // Nothing points at the Keycloak user yet; left behind it would hold
      // the email until the orphan rule in createKeycloakUser clears it.
      await this.keycloakService
        .deleteUser(keycloakId)
        .catch((cleanup) =>
          this.logger.warn(
            `Failed to remove Keycloak user ${keycloakId} after a failed sign-up: ${cleanup}`,
          ),
        );
      throw error;
    }
  }

  // Keycloak's own "verify email" mail, its link ending on the sign-in page
  // of the account's role (`fromApp`: asked for in the mobile app, see
  // verifiedRedirectUri). A failure is only logged: the account exists, and
  // its owner can ask for the mail again from the sign-in page.
  async sendVerificationEmail(
    user: Pick<User, 'keycloakId' | 'role'>,
    fromApp = false,
  ) {
    if (!user.keycloakId) return;
    try {
      await this.keycloakService.sendVerifyEmail(
        user.keycloakId,
        verifiedRedirectUri(
          this.configService.get<string>('FRONTEND_URL') ??
            'http://localhost:3001',
          user.role,
          fromApp,
        ),
      );
    } catch (error) {
      this.logger.warn(
        `Failed to send the verification email for Keycloak user ${user.keycloakId}: ${error}`,
      );
    }
  }

  async isEmailVerified(user: Pick<User, 'keycloakId'>): Promise<boolean> {
    // An account from before Keycloak was in use when it was created, which
    // is as good as verified (keycloak-auth.md).
    if (!user.keycloakId) return true;
    return this.keycloakService.isEmailVerified(user.keycloakId);
  }

  // Carries an account from before Keycloak over at its first sign-in: the
  // password the user just typed is checked against the old hash and becomes
  // their Keycloak password, the email counts as verified, and the hash is
  // dropped. Returns false when the password doesn't match the hash.
  async carryOverToKeycloak(user: User, password: string): Promise<boolean> {
    if (!user.password || !(await bcrypt.compare(password, user.password))) {
      return false;
    }
    let keycloakId: string;
    try {
      keycloakId = await this.keycloakService.createUser({
        email: user.email,
        name: user.name,
        password,
        emailVerified: true,
        locale: getCurrentLocale(),
      });
    } catch (error) {
      if (!(error instanceof KeycloakConflictError)) throw error;
      // Carried over before, but the row never got its id (or the demo
      // data was removed and seeded again): take that Keycloak user over.
      const existing = await this.keycloakService.findUserByEmail(user.email);
      if (!existing) throw new KeycloakUnavailableError('user vanished');
      keycloakId = existing.id;
      await this.keycloakService.setPassword(keycloakId, password);
      await this.keycloakService.markEmailVerified(keycloakId);
    }
    await this.userRepository.update(user.id, { keycloakId, password: null });
    user.keycloakId = keycloakId;
    user.password = null;
    this.logger.log(`Carried user id=${user.id} over to Keycloak`);
    return true;
  }

  private async createKeycloakUser(dto: CreateUserDto): Promise<string> {
    const newUser = {
      email: dto.email,
      name: dto.name,
      password: dto.password,
      emailVerified: false,
      locale: getCurrentLocale(),
    };
    try {
      return await this.keycloakService.createUser(newUser);
    } catch (error) {
      if (!(error instanceof KeycloakConflictError)) throw error;
      const existing = await this.keycloakService.findUserByEmail(dto.email);
      const isOrphan =
        existing !== null &&
        Date.now() - existing.createdTimestamp >=
          ORPHAN_KEYCLOAK_USER_MIN_AGE_MS &&
        !(await this.userRepository.exists({
          where: { keycloakId: existing.id },
          withDeleted: true,
        }));
      if (!isOrphan) throw new ConflictException(t('user.emailInUse'));
      this.logger.warn(
        `Replacing orphan Keycloak user ${existing.id} for a new sign-up`,
      );
      await this.keycloakService.deleteUser(existing.id);
      return this.keycloakService.createUser(newUser);
    }
  }

  // Keycloak has no "is this the password" call: sign in with it, and end
  // that session at once. An account not carried over yet still has its
  // bcrypt hash.
  private async passwordMatches(user: User, password: string) {
    if (!user.keycloakId) {
      return !!user.password && bcrypt.compare(password, user.password);
    }
    try {
      const tokens = await this.keycloakService.passwordGrant(
        user.email,
        password,
      );
      await this.keycloakService
        .logout(tokens.refreshToken)
        .catch(() => undefined);
      return true;
    } catch (error) {
      if (!(error instanceof KeycloakLoginError)) throw error;
      // Keycloak checks the password before it asks for the email.
      return error.reason === 'emailNotVerified';
    }
  }

  async registerAsUser(dto: RegisterUserDto): Promise<User> {
    return this.createWithRole(
      dto,
      Role.USER,
      undefined,
      LEGAL_DOCUMENTS_VERSION,
    );
  }

  // A first sign-in with Google (AuthService.googleSignIn): Keycloak made
  // the user when Google handed it over, so only the row is left — a client
  // account with no password, its email verified by Google, and only what
  // Google gives. Phone and date of birth can be added on the profile page.
  // The sign-in page says that continuing with Google means agreeing to the
  // legal documents, so that is recorded like a ticked sign-up box.
  async createFromGoogle(
    keycloakId: string,
    email: string,
    googleName?: string,
  ): Promise<User> {
    const existingUser = await this.userRepository.findOne({
      where: { email },
      withDeleted: true,
    });
    if (existingUser) {
      throw new ConflictException(
        t(
          existingUser.deletedAt
            ? 'user.emailPendingDeletion'
            : 'user.emailInUse',
        ),
      );
    }
    this.logger.log(`Creating USER email=${email} through Google`);
    const savedUser = await this.userRepository.save(
      this.userRepository.create({
        email,
        name: googleName?.trim() || email.split('@')[0],
        phone: null,
        dateOfBirth: null,
        password: null,
        keycloakId,
        role: Role.USER,
        termsAcceptedAt: new Date(),
        termsVersion: LEGAL_DOCUMENTS_VERSION,
      }),
    );
    return this.withAvatarUrl(this.withoutPassword(savedUser));
  }

  async getSignInMethods(userId: number): Promise<SignInMethods> {
    const user = await this.findByIdWithPassword(userId);
    if (!user) throw new NotFoundException();
    if (!user.keycloakId) {
      // Not carried over yet: only ever had a password.
      return { password: true, google: false };
    }
    const [password, providers] = await Promise.all([
      this.keycloakService.hasPassword(user.keycloakId),
      this.keycloakService.linkedIdentityProviders(user.keycloakId),
    ]);
    return { password, google: providers.includes(GOOGLE_IDP_ALIAS) };
  }

  // Only once there is a password to sign in with instead.
  async unlinkGoogle(userId: number): Promise<SignInMethods> {
    const methods = await this.getSignInMethods(userId);
    if (!methods.google) return methods;
    if (!methods.password) {
      throw new BadRequestException(t('user.googleUnlinkNeedsPassword'));
    }
    const { keycloakId } = await this.userRepository.findOneByOrFail({
      id: userId,
    });
    // Linked to Google means it is in Keycloak.
    if (keycloakId) {
      await this.keycloakService.unlinkIdentityProvider(
        keycloakId,
        GOOGLE_IDP_ALIAS,
      );
    }
    this.logger.log(`Unlinked Google from user id=${userId}`);
    return { ...methods, google: false };
  }

  // Before the mail goes out: an account with a password confirms with it,
  // and one that can't be deleted yet (money, open consultations) would
  // only waste the code.
  async requestDeletionCode(userId: number): Promise<IssuedDeletionCode> {
    const user = await this.findByIdWithPassword(userId);
    if (!user) throw new NotFoundException();
    if (await this.hasPassword(user)) {
      throw new BadRequestException(t('user.deletionNeedsPassword'));
    }
    await this.accountDeletionGuard.assertDeletable(userId);
    return this.deletionCodes.issue(user);
  }

  async findAll(query: QueryUserDto): Promise<Paginated<User>> {
    // The platform's own admin and accountant aren't managed here: the list
    // only shows clients and lawyers — filtered right in the query so
    // pagination/totals come out correct.
    const qb = this.userRepository
      .createQueryBuilder('user')
      .where('user.role NOT IN (:...staffRoles)', { staffRoles: STAFF_ROLES });

    if (query.search?.trim()) {
      const search = `%${query.search.trim()}%`;
      qb.andWhere(
        '(unaccent(LOWER(user.name)) LIKE unaccent(LOWER(:search)) OR unaccent(LOWER(user.email)) LIKE unaccent(LOWER(:search)) OR user.phone LIKE :search)',
        { search },
      );
    }

    if (query.role) {
      qb.andWhere('user.role = :role', { role: query.role });
    }

    const showDeleted = query.status === UserStatusFilter.DELETED;
    if (showDeleted) {
      // Anonymized accounts are gone as far as the admin is concerned.
      qb.withDeleted().andWhere(
        'user.deletedAt IS NOT NULL AND user.anonymizedAt IS NULL',
      );
    } else if (query.status === UserStatusFilter.ACTIVE) {
      qb.andWhere('user.isActive = :isActive', { isActive: true });
    } else if (query.status === UserStatusFilter.LOCKED) {
      qb.andWhere('user.isActive = :isActive', { isActive: false });
    }

    if (query.nameSortOrder) {
      qb.orderBy('user.name', query.nameSortOrder);
    } else if (showDeleted) {
      qb.orderBy('user.deletedAt', 'DESC');
    } else {
      qb.orderBy('user.created_At', 'DESC');
    }

    const result = await paginate(qb, query);
    result.items = result.items.map((user) =>
      this.withPurgeDate(this.withAvatarUrl(user)),
    );
    // The deleted list is where an admin sorts out money left behind, so it
    // carries each wallet's balance and whether it was already written out.
    if (showDeleted && result.items.length > 0) {
      await this.attachWalletState(result.items);
    }
    return result;
  }

  async findOne(id: number): Promise<User | null> {
    const user = await this.userRepository.findOneBy({ id });
    return user ? this.withAvatarUrl(user) : null;
  }

  // For the token checks (JwtStrategy, refresh), which have to tell a
  // deleted account (soft-deleted or already anonymized) apart from a locked
  // one — findOne skips both. `keycloakId` is the token's "sub".
  findByKeycloakIdIncludingDeleted(keycloakId: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { keycloakId },
      withDeleted: true,
    });
  }

  async update(id: number, updateUserDto: UpdateUserDto): Promise<User | null> {
    const user = await this.userRepository.findOneBy({ id });

    if (!user) {
      return null;
    }

    const updateData = Object.fromEntries(
      Object.entries(updateUserDto).filter(([, value]) => value !== undefined),
    ) as Partial<Pick<User, 'name' | 'phone' | 'dateOfBirth' | 'isActive'>>;

    if (Object.keys(updateData).length > 0) {
      await this.userRepository.update(id, updateData);
    }

    const updated = await this.userRepository.findOneBy({ id });
    return updated ? this.withAvatarUrl(updated) : null;
  }

  async updateProfile(
    id: number,
    updateProfileDto: UpdateProfileDto,
  ): Promise<User | null> {
    const user = await this.userRepository.findOneBy({ id });

    if (!user) {
      return null;
    }

    const updateData = Object.fromEntries(
      Object.entries(updateProfileDto).filter(
        ([, value]) => value !== undefined,
      ),
    ) as Partial<Pick<User, 'name' | 'phone' | 'dateOfBirth'>>;

    if (Object.keys(updateData).length > 0) {
      await this.userRepository.update(id, updateData);
    }

    const updated = await this.userRepository.findOneBy({ id });
    return updated ? this.withAvatarUrl(updated) : null;
  }

  // The old image (if any) is deleted from MinIO AFTER the new one saves
  // successfully — avoids leaving the user with no avatar at all if the
  // new upload fails partway through. Best-effort: a failure deleting the
  // old image is only logged, it doesn't block the response (unlike a new
  // upload failure — that one MUST block, since the user would otherwise
  // have no avatar to show at all).
  async uploadAvatar(
    id: number,
    file: Express.Multer.File,
  ): Promise<User | null> {
    if (!file) {
      throw new BadRequestException(t('validation.fileRequired'));
    }

    if (!AVATAR_ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(t('user.avatarTypeNotAllowed'));
    }

    if (file.size > MAX_AVATAR_FILE_SIZE) {
      throw new BadRequestException(t('user.avatarTooLarge'));
    }

    const user = await this.userRepository.findOneBy({ id });
    if (!user) {
      return null;
    }

    const extension = extname(file.originalname).toLowerCase();
    const objectKey = `${AVATAR_OBJECT_PREFIX}${randomUUID()}${extension}`;

    await this.minioService.uploadBuffer({
      objectKey,
      buffer: file.buffer,
      mimeType: file.mimetype,
    });

    const previousObjectKey = user.avatarObjectKey;
    user.avatarObjectKey = objectKey;
    await this.userRepository.save(user);

    if (previousObjectKey) {
      try {
        await this.minioService.removeObject(previousObjectKey);
      } catch (error) {
        this.logger.warn(
          `Failed to remove previous avatar key=${previousObjectKey}: ${error}`,
        );
      }
    }

    return this.withAvatarUrl(user);
  }

  async removeAvatar(id: number): Promise<User | null> {
    const user = await this.userRepository.findOneBy({ id });
    if (!user) {
      return null;
    }

    if (user.avatarObjectKey) {
      const objectKey = user.avatarObjectKey;
      user.avatarObjectKey = null;
      await this.userRepository.save(user);
      try {
        await this.minioService.removeObject(objectKey);
      } catch (error) {
        this.logger.warn(`Failed to remove avatar key=${objectKey}: ${error}`);
      }
    }

    return this.withAvatarUrl(user);
  }

  // Shared by an admin's delete and a self-deletion: the account is blocked
  // right away (login, the JWT check and every other read skip it, see
  // User.deletedAt) and AccountPurgeService anonymizes it after the grace
  // period. Only a live account matches, so deleting twice doesn't push the
  // purge date back. Returns false when there is no such live account.
  async softDelete(
    id: number,
    deletedById: number,
    // Self-deletions only; an admin's delete carries no reason.
    reason: Partial<Pick<DeleteAccountDto, 'reason' | 'note'>> = {},
  ): Promise<boolean> {
    const user = await this.userRepository.findOneBy({ id });
    if (!user) {
      return false;
    }
    if (isStaffRole(user.role)) {
      throw new ForbiddenException(t('user.staffCannotBeDeleted'));
    }
    // Money and unfinished consultations come first (§7): deleting blocks
    // the account at once, so whatever is left in the wallet could never be
    // withdrawn. The forced delete that refunds instead is step 5.4.
    await this.accountDeletionGuard.assertDeletable(id);

    const result = await this.userRepository
      .createQueryBuilder()
      .update(User)
      .set({
        deletedAt: () => 'CURRENT_TIMESTAMP',
        deletedById,
        deletionReason: reason.reason ?? null,
        deletionNote:
          reason.reason === DeletionReason.OTHER ? (reason.note ?? null) : null,
      })
      .where('id = :id AND "deletedAt" IS NULL', { id })
      .execute();
    if (result.affected) {
      this.logger.log(`Soft-deleted user id=${id} by user id=${deletedById}`);
    }
    return !!result.affected;
  }

  // Forced delete (§7): the account goes even though its wallet still has
  // money in it and consultations are still open. All of it happens in one
  // transaction, in this order, so nothing can be spent in between:
  //
  //   block the account → cancel and refund its consultations → write out
  //   whatever is left in the wallet
  //
  // The refunds have to land before the wallet is written out, or money
  // that just came back from ESCROW would stay in a deleted account. The
  // admin then transfers the amount by hand, the way a payout works.
  //
  // A consultation under dispute still blocks the deletion: that money has
  // been released and is being argued over (step 7), so it isn't the
  // deletion's to undo.
  async forceDelete(
    id: number,
    adminId: number,
    note: string,
  ): Promise<ForcedDeletion | null> {
    const user = await this.userRepository.findOneBy({ id });
    if (!user) return null;
    if (isStaffRole(user.role)) {
      throw new ForbiddenException(t('user.staffCannotBeDeleted'));
    }
    if ((await this.cancellations.countDisputes(id)) > 0) {
      throw new BadRequestException(t('user.deletionBlockedByDispute'));
    }

    const outcome = await this.dataSource.transaction(async (manager) => {
      const result = await manager
        .createQueryBuilder()
        .update(User)
        .set({
          deletedAt: () => 'CURRENT_TIMESTAMP',
          deletedById: adminId,
        })
        .where('id = :id AND "deletedAt" IS NULL', { id })
        .execute();
      if (!result.affected) return null;
      const cancelled = await this.cancellations.cancelAll(
        manager,
        id,
        adminId,
      );
      const refunded = await this.walletService.refundOnAccountDeletion(
        manager,
        id,
        adminId,
        note,
      );
      await this.auditLog.record(manager, {
        actor: adminId,
        action: AuditAction.USER_FORCE_DELETED,
        targetType: AuditTargetType.USER,
        targetId: id,
        // No email: this row is never anonymised, the id is enough.
        data: {
          role: user.role,
          refundedAmount: refunded,
          cancelledConsultations: cancelled,
          note,
        },
      });
      return { cancelled, refunded };
    });
    if (outcome === null) return null;
    this.logger.log(
      `Force-deleted user id=${id} by admin id=${adminId}, cancelled ${outcome.cancelled} consultation(s), wrote out ${outcome.refunded}`,
    );
    return {
      deletedId: id,
      refundedAmount: outcome.refunded,
      cancelledConsultations: outcome.cancelled,
    };
  }

  // Re-asks for the password; an account without one (made through
  // Google) types the code mailed by requestDeletionCode instead.
  async deleteOwnAccount(id: number, dto: DeleteAccountDto): Promise<void> {
    const user = await this.findByIdWithPassword(id);
    if (!user) throw new BadRequestException(t('user.passwordInvalid'));

    if (await this.hasPassword(user)) {
      if (!dto.password) {
        throw new BadRequestException(t('validation.passwordRequired'));
      }
      if (!(await this.passwordMatches(user, dto.password))) {
        throw new BadRequestException(t('user.passwordInvalid'));
      }
      await this.softDelete(id, id, dto);
      return;
    }

    if (!dto.code) {
      throw new BadRequestException(t('user.deletionCodeRequired'));
    }
    await this.deletionCodes.consume(id, dto.code);
    try {
      await this.softDelete(id, id, dto);
    } catch (error) {
      await this.deletionCodes.giveBack(id);
      throw error;
    }
  }

  private async hasPassword(user: User): Promise<boolean> {
    if (!user.keycloakId) return !!user.password;
    return this.keycloakService.hasPassword(user.keycloakId);
  }

  // Only during the grace period — once the purge job has anonymized the
  // account there is nothing left to restore.
  async restore(id: number): Promise<User | null> {
    const result = await this.userRepository
      .createQueryBuilder()
      .update(User)
      .set({
        deletedAt: null,
        deletedById: null,
        deletionReason: null,
        deletionNote: null,
      })
      .where(
        'id = :id AND "deletedAt" IS NOT NULL AND "anonymizedAt" IS NULL',
        { id },
      )
      .execute();
    if (!result.affected) {
      return null;
    }
    this.logger.log(`Restored user id=${id}`);
    return this.findOne(id);
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOneBy({ email });
  }

  // withDeleted so login can tell a deleted account apart (see
  // AuthService.login). The password is the bcrypt hash of an account not
  // carried over to Keycloak yet.
  async findByEmailWithPassword(email: string): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder('user')
      .withDeleted()
      .addSelect('user.password')
      .where('user.email = :email', { email })
      .getOne();
  }

  async findByIdWithPassword(id: number): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.id = :id', { id })
      .getOne();
  }

  // `currentSessionId` is the Keycloak session ("sid") of the device making
  // the change: it stays signed in, every other device is signed out.
  async changePassword(
    userId: number,
    changePasswordDto: ChangePasswordDto,
    currentSessionId?: string,
  ): Promise<ChangePasswordResult> {
    const user = await this.findByIdWithPassword(userId);

    if (!user) {
      return { type: 'NOT_FOUND' };
    }

    if (
      !(await this.passwordMatches(user, changePasswordDto.currentPassword))
    ) {
      return { type: 'INVALID_CURRENT_PASSWORD' };
    }

    await this.setPassword(userId, changePasswordDto.newPassword);
    await this.endSessions(userId, currentSessionId);
    return { type: 'SUCCESS' };
  }

  // Signs the account out of its Keycloak sessions after a password change:
  // all of them, or all but `keepSessionId`. Best effort — the password is
  // already changed, and failing the request now would leave the caller
  // retrying with a password that no longer works. Access tokens already
  // out stop at once for the web app and the mobile app (their session
  // rows end here); others still run until they expire (15 minutes).
  async endSessions(userId: number, keepSessionId?: string): Promise<void> {
    const user = await this.userRepository.findOneBy({ id: userId });
    if (!user?.keycloakId) return;
    try {
      await this.userSessions.endAll(
        userId,
        SessionEndReason.PASSWORD,
        keepSessionId,
      );
      if (keepSessionId) {
        await this.keycloakService.endOtherSessions(
          user.keycloakId,
          keepSessionId,
        );
      } else {
        await this.keycloakService.endAllSessions(user.keycloakId);
      }
    } catch (error) {
      this.logger.warn(
        `Failed to end the Keycloak sessions of user ${userId}: ${error}`,
      );
    }
  }

  // Also the end of the forgot-password flow, whose link proved the user
  // owns the email — so it counts as verified from here on.
  async setPassword(userId: number, newPassword: string): Promise<void> {
    const user = await this.findByIdWithPassword(userId);
    if (!user) return;
    if (!user.keycloakId) {
      // Not carried over yet: the new password is where it starts.
      user.password = await bcrypt.hash(newPassword, 10);
      await this.carryOverToKeycloak(user, newPassword);
      return;
    }
    await this.keycloakService.setPassword(user.keycloakId, newPassword);
    await this.keycloakService.markEmailVerified(user.keycloakId);
  }

  // Anti-abuse: checked BEFORE calling the AI service for a new chat turn
  // (see ChatMessagesService.addMessage/addMessageStream) — a fixed
  // TOKEN_QUOTA_WINDOW_HOURS-long window per user, reset the moment it's
  // found expired. Throws 429 (same shape as AppThrottlerGuard) when the
  // CURRENT window is already at/over TOKEN_QUOTA_MAX_TOKENS, so the AI
  // call (the expensive part) never happens. Does NOT itself add usage —
  // see recordTokenUsage(), called separately once the real token cost of
  // the turn is known.
  async ensureWithinTokenQuota(userId: number): Promise<void> {
    const maxTokens =
      Number(this.configService.get<string>('TOKEN_QUOTA_MAX_TOKENS')) ||
      DEFAULT_TOKEN_QUOTA_MAX_TOKENS;
    const windowHours =
      Number(this.configService.get<string>('TOKEN_QUOTA_WINDOW_HOURS')) ||
      DEFAULT_TOKEN_QUOTA_WINDOW_HOURS;
    const windowMs = windowHours * 60 * 60 * 1000;

    const user = await this.userRepository.findOneByOrFail({ id: userId });
    const now = new Date();
    const tokenWindowStart = user.tokenWindowStart;
    const windowExpired =
      !tokenWindowStart ||
      now.getTime() - tokenWindowStart.getTime() >= windowMs;

    if (windowExpired) {
      await this.userRepository.update(userId, {
        tokenWindowStart: now,
        tokensUsedInWindow: 0,
      });
      return;
    }

    if (user.tokensUsedInWindow >= maxTokens) {
      const resetAt = tokenWindowStart.getTime() + windowMs;
      const minutesLeft = Math.max(
        1,
        Math.ceil((resetAt - now.getTime()) / 60_000),
      );
      throw new HttpException(
        t('chat.tokenQuotaExceeded', { minutes: minutesLeft }),
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  // Adds this turn's real token cost to the user's current window — called
  // AFTER a successful AI call (ask/askStream/generateTitle/
  // generateTitleStream, see ChatMessagesService), alongside
  // ChatSessionService.addTokenUsage (that one tracks per-session totals
  // for the dashboard, this one tracks per-user usage for the quota).
  // Atomic increment (not read-then-write) so concurrent requests from the
  // same user don't lose an update racing each other.
  async recordTokenUsage(userId: number, totalTokens: number): Promise<void> {
    if (!totalTokens) return;

    await this.userRepository
      .createQueryBuilder()
      .update(User)
      .set({
        tokensUsedInWindow: () => `"tokensUsedInWindow" + :totalTokens`,
      })
      .where('id = :userId', { userId })
      .setParameters({ totalTokens })
      .execute();
  }

  getDeletionGraceDays(): number {
    return getDeletionGraceDays(this.configService);
  }

  // One query for the page, not one per row.
  private async attachWalletState(users: User[]): Promise<void> {
    const userIds = users.map((user) => user.id);
    const wallets = await this.dataSource.manager.find(Wallet, {
      where: { userId: In(userIds) },
    });
    const refunds = await this.dataSource.manager.find(WalletTransaction, {
      where: {
        type: WalletTransactionType.ACCOUNT_DELETION_REFUND,
        refType: 'account_deletion',
        refId: In(userIds),
      },
      select: { refId: true },
    });
    const balances = new Map(
      wallets.map((wallet) => [
        wallet.userId,
        wallet.balance + wallet.pendingBalance,
      ]),
    );
    const refunded = new Set(refunds.map((row) => row.refId));
    for (const user of users) {
      user.walletBalance = balances.get(user.id) ?? 0;
      user.walletRefunded = refunded.has(user.id);
    }
  }

  private withPurgeDate(user: User): User {
    user.purgeAt = user.deletedAt
      ? getPurgeDate(user.deletedAt, this.getDeletionGraceDays())
      : null;
    return user;
  }

  private withoutPassword(user: User): User {
    const safeUser = { ...user } as Partial<User> & {
      password?: string;
    };
    delete safeUser.password;

    return safeUser as User;
  }
}

// What a forced delete did, for the admin's confirmation message.
export interface ForcedDeletion {
  deletedId: number;
  refundedAmount: number;
  cancelledConsultations: number;
}
