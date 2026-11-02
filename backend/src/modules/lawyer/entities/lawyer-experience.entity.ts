import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ExperienceType, LawyerExperienceStatus } from '../enums/lawyer.enums';
import { LawyerProfile } from './lawyer-profile.entity';
import { LawyerVerificationRequest } from './lawyer-verification-request.entity';

// Education and work history shown on the public profile. The admin vouches
// for it like the documents: once the lawyer is approved, entries change only
// through a credential update request (same status / proposed-by /
// superseded-by columns as LawyerDocument).
@Entity('LawyerExperiences')
export class LawyerExperience {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  lawyerProfileId: number;

  @ManyToOne(() => LawyerProfile, (profile) => profile.experiences, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'lawyerProfileId' })
  lawyerProfile: LawyerProfile;

  @Column({
    type: 'enum',
    enum: ExperienceType,
    enumName: 'lawyerexperiences_type_enum',
  })
  type: ExperienceType;

  @Column({
    type: 'enum',
    enum: LawyerExperienceStatus,
    enumName: 'lawyerexperiences_status_enum',
    default: LawyerExperienceStatus.ACTIVE,
  })
  status: LawyerExperienceStatus;

  // The credential update request that proposed this entry (null for
  // entries added before the first approval).
  @Column({ type: 'int', nullable: true })
  proposedByRequestId: number | null;

  @ManyToOne(
    () => LawyerVerificationRequest,
    (request) => request.proposedExperiences,
    { onDelete: 'SET NULL', nullable: true },
  )
  @JoinColumn({ name: 'proposedByRequestId' })
  proposedByRequest: LawyerVerificationRequest | null;

  // Set when an approved credential update removed or replaced this entry.
  @Column({ type: 'int', nullable: true })
  supersededByRequestId: number | null;

  @ManyToOne(
    () => LawyerVerificationRequest,
    (request) => request.supersededExperiences,
    { onDelete: 'SET NULL', nullable: true },
  )
  @JoinColumn({ name: 'supersededByRequestId' })
  supersededByRequest: LawyerVerificationRequest | null;

  @Column({ type: 'timestamptz', nullable: true })
  supersededAt: Date | null;

  @Column()
  title: string;

  @Column()
  organization: string;

  // Where the workplace is — required for a current one (see
  // needsWorkAddress), checked by the admin. Always null for education.
  @Column({ type: 'varchar', nullable: true })
  address: string | null;

  // 'YYYY-MM-DD' strings — a date column has no time zone to convert.
  @Column({ type: 'date', nullable: true })
  fromDate: string | null;

  // null = still ongoing.
  @Column({ type: 'date', nullable: true })
  toDate: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
