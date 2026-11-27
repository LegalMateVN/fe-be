import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ChatSession } from '../../chat-session/entities/chat-session.entity';
import { Role } from 'src/global/globalEnum';
import { DeletionReason } from '../enums/deletion-reason.enum';

@Entity('Users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ unique: true })
  email: string;

  // null for an account made through Google until its owner adds one
  // (keycloak-auth.md); the email sign-up forms require it.
  @Column({ type: 'varchar', nullable: true })
  phone: string | null;

  // The "sub" of the account's Keycloak tokens (keycloak-auth.md). null
  // until the account exists in Keycloak: an account from before Keycloak
  // gets it at its first sign-in, an anonymized one loses it.
  @Column({ type: 'uuid', nullable: true, unique: true })
  keycloakId: string | null;

  // bcrypt hash of an account not carried over to Keycloak yet; null once
  // it is (Keycloak holds the password from then on).
  @Exclude()
  @Column({ type: 'varchar', select: false, nullable: true })
  password: string | null;

  // null only on an anonymized account (see anonymizedAt).
  @Column({ type: 'date', nullable: true })
  dateOfBirth: Date | null;

  @Column({ default: true })
  isActive: boolean;

  // Points to an object in MinIO (prefix "avatars/") — see MinioService
  // for how the public URL is built from this key. null = no avatar
  // uploaded yet, the FE shows the name's first letter instead.
  @Column({ type: 'varchar', nullable: true })
  avatarObjectKey: string | null;

  // NOT a DB column (no @Column) — UserService.withAvatarUrl() attaches
  // this value itself (built from avatarObjectKey, pointing to
  // AvatarPublicController on the Backend domain) before returning the
  // response, so the FE can use the URL directly instead of assembling it
  // from the object key itself.
  avatarUrl?: string | null;

  @CreateDateColumn()
  created_At: Date;

  @UpdateDateColumn()
  updated_At: Date;

  @Column({
    type: 'enum',
    enum: Role,
    default: Role.USER,
  })
  role: Role;

  // Anti-abuse token quota (see UserService.ensureWithinTokenQuota) — the
  // start of the CURRENT fixed window (reset when now() - tokenWindowStart
  // exceeds TOKEN_QUOTA_WINDOW_HOURS), null until the user's first chat
  // request after this column was added. Not touched by the regular
  // update()/save() paths, only by the quota check/record methods.
  @Column({ type: 'timestamp', nullable: true })
  tokenWindowStart: Date | null;

  @Column({ type: 'int', default: 0 })
  tokensUsedInWindow: number;

  // Soft delete (see UserService.softDelete). @DeleteDateColumn makes every
  // TypeORM read — login, the JWT check, password reset, joins from lawyer
  // profiles — skip a deleted account by default; the few places that need
  // it (admin's deleted list, restore, the purge job, the email check on
  // sign-up) opt in with withDeleted.
  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  // Who deleted it: the user's own id for a self-deletion, otherwise the
  // admin's.
  @Column({ type: 'int', nullable: true })
  deletedById: number | null;

  // Self-deletions only (required there; null for an admin's delete). The
  // note is the user's own words for DeletionReason.OTHER; the purge clears
  // it (free text may hold personal data) but keeps the reason for
  // statistics.
  @Column({
    type: 'enum',
    enum: DeletionReason,
    enumName: 'users_deletionreason_enum',
    nullable: true,
  })
  deletionReason: DeletionReason | null;

  @Column({ type: 'text', nullable: true })
  deletionNote: string | null;

  // Set by AccountPurgeService when the grace period ends: the personal data
  // is wiped but the row stays, so records that must be kept (consultations,
  // transactions) still point at it. No longer restorable from then on.
  @Column({ type: 'timestamptz', nullable: true })
  anonymizedAt: Date | null;

  // When the account agreed to the legal documents at sign-up, and which
  // version of them (LEGAL_DOCUMENTS_VERSION, src/modules/legal). Null for
  // accounts made before sign-up asked, and for admins.
  @Column({ type: 'timestamptz', nullable: true })
  termsAcceptedAt: Date | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  termsVersion: string | null;

  // NOT a DB column — the date the purge job anonymizes this account,
  // attached by UserService.withPurgeDate to deleted accounts only.
  purgeAt?: Date | null;

  // NOT DB columns — what the account's wallet still holds and whether a
  // forced delete already wrote it out, attached to the admin's "deleted"
  // list only (phase2-data-model.md §7).
  walletBalance?: number;
  walletRefunded?: boolean;

  @OneToMany(() => ChatSession, (session) => session.user)
  sessions: ChatSession[];
}
