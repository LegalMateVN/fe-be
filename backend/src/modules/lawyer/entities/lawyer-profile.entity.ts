import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PracticeArea } from '../../practice-area/entities/practice-area.entity';
import { User } from '../../user/entities/user.entity';
import { AvailabilityStatus, VerificationStatus } from '../enums/lawyer.enums';
import { LawyerDocument } from './lawyer-document.entity';
import { LawyerExperience } from './lawyer-experience.entity';
import { LawyerService } from './lawyer-service.entity';
import { LawyerVerificationRequest } from './lawyer-verification-request.entity';

// 1-1 with a Users row whose role is 'lawyer'. Created empty (draft) at
// registration; the lawyer fills it in and submits it for review. Only
// approved profiles of active accounts are ever shown to users.
@Entity('LawyerProfiles')
export class LawyerProfile {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  userId: number;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  // Used in public URLs instead of the sequential id.
  @Column({ type: 'uuid', unique: true, default: () => 'gen_random_uuid()' })
  slug: string;

  @Column({ type: 'text', nullable: true })
  bio: string | null;

  @Column({ type: 'int', nullable: true })
  yearsOfExperience: number | null;

  // Unique among non-null values (partial index UQ_LawyerProfiles_licenseNumber).
  @Column({ type: 'varchar', nullable: true })
  licenseNumber: string | null;

  @Column({ type: 'varchar', nullable: true })
  barAssociation: string | null;

  @Column({ type: 'varchar', nullable: true })
  lawFirm: string | null;

  @Column({ type: 'varchar', nullable: true })
  province: string | null;

  @Column({
    type: 'enum',
    enum: VerificationStatus,
    enumName: 'lawyerprofiles_verificationstatus_enum',
    default: VerificationStatus.DRAFT,
  })
  verificationStatus: VerificationStatus;

  // Latest rejection reason, shown on the lawyer's banner; the full history
  // lives in LawyerVerificationRequests.
  @Column({ type: 'text', nullable: true })
  rejectionReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  approvedAt: Date | null;

  @Column({
    type: 'enum',
    enum: AvailabilityStatus,
    enumName: 'lawyerprofiles_availabilitystatus_enum',
    default: AvailabilityStatus.OFFLINE,
  })
  availabilityStatus: AvailabilityStatus;

  @Column({ type: 'timestamptz', nullable: true })
  lastSeenAt: Date | null;

  @Column({ default: true })
  isAcceptingRequests: boolean;

  // The new-lawyer fee (accountant-voucher.md § B8 L1), copied from
  // PlatformSettings when the profile is approved: clients who hire before
  // newLawyerFeeEndsAt are charged this percent. Both null = no promotion
  // (approved before it existed, or while it was off). See
  // lawyer-fee.rules.ts.
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  newLawyerFeePercent: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  newLawyerFeeEndsAt: Date | null;

  // When each notice went out (welcome, 24 hours left, ended), so the
  // every-minute job (NewLawyerFeeNoticeService) sends each one once.
  @Column({ type: 'timestamptz', nullable: true })
  newLawyerFeeStartedSentAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  newLawyerFeeEndingSentAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  newLawyerFeeEndedSentAt: Date | null;

  // Denormalized counters, maintained by later steps (reviews, consultations)
  // so the lawyer list doesn't aggregate on every query.
  @Column({
    type: 'numeric',
    precision: 3,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  avgRating: number;

  @Column({ type: 'int', default: 0 })
  reviewCount: number;

  @Column({ type: 'int', default: 0 })
  completedCount: number;

  @Column({ type: 'int', default: 0 })
  cancelCount: number;

  @Column({ type: 'int', default: 0 })
  noShowCount: number;

  @ManyToMany(() => PracticeArea)
  @JoinTable({
    name: 'LawyerPracticeAreas',
    joinColumn: { name: 'lawyerProfileId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'practiceAreaId', referencedColumnName: 'id' },
  })
  practiceAreas: PracticeArea[];

  @OneToMany(() => LawyerExperience, (experience) => experience.lawyerProfile)
  experiences: LawyerExperience[];

  @OneToMany(() => LawyerDocument, (document) => document.lawyerProfile)
  documents: LawyerDocument[];

  @OneToMany(() => LawyerService, (service) => service.lawyerProfile)
  services: LawyerService[];

  @OneToMany(
    () => LawyerVerificationRequest,
    (request) => request.lawyerProfile,
  )
  verificationRequests: LawyerVerificationRequest[];

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
