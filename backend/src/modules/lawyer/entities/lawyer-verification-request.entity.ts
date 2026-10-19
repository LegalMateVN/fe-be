import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import {
  ExperienceType,
  LawyerDocumentType,
  VerificationRequestStatus,
} from '../enums/lawyer.enums';
import { LawyerProfile } from './lawyer-profile.entity';

// What the lawyer submitted, frozen at submission time — the admin's
// decision refers to exactly this, even if the profile changes later.
export interface LawyerProfileSnapshot {
  name: string;
  email: string;
  phone: string;
  bio: string | null;
  yearsOfExperience: number | null;
  licenseNumber: string | null;
  barAssociation: string | null;
  lawFirm: string | null;
  province: string | null;
  practiceAreas: { id: number; name: string }[];
  experiences: {
    type: ExperienceType;
    title: string;
    organization: string;
    fromDate: string | null;
    toDate: string | null;
  }[];
  documents: { id: number; type: LawyerDocumentType; fileName: string }[];
}

// One row per submission. At most one pending row per profile
// (UQ_LawyerVerificationRequests_one_pending).
@Entity('LawyerVerificationRequests')
export class LawyerVerificationRequest {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  lawyerProfileId: number;

  @ManyToOne(() => LawyerProfile, (profile) => profile.verificationRequests, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'lawyerProfileId' })
  lawyerProfile: LawyerProfile;

  @Column({ type: 'jsonb' })
  snapshot: LawyerProfileSnapshot;

  @Column({
    type: 'enum',
    enum: VerificationRequestStatus,
    enumName: 'lawyerverificationrequests_status_enum',
    default: VerificationRequestStatus.PENDING,
  })
  status: VerificationRequestStatus;

  @Column({ type: 'text', nullable: true })
  reason: string | null;

  @Column({ type: 'int', nullable: true })
  reviewedById: number | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'reviewedById' })
  reviewedBy: User | null;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  submittedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;
}
