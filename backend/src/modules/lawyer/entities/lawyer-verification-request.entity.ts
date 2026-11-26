import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import {
  ExperienceType,
  LawyerDocumentType,
  VerificationRequestStatus,
  VerificationRequestType,
} from '../enums/lawyer.enums';
import { LawyerDocument } from './lawyer-document.entity';
import { LawyerExperience } from './lawyer-experience.entity';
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
    // Absent in snapshots taken before workplace addresses existed.
    address?: string | null;
    fromDate: string | null;
    toDate: string | null;
  }[];
  documents: { id: number; type: LawyerDocumentType; fileName: string }[];
}

// What a profile update request would change. The proposed values are
// stored in full (they start as copies of the current ones), so the change
// is whatever differs from the live profile.
export interface ProposedCredentialChanges {
  licenseNumber: string | null;
  barAssociation: string | null;
  // The rest of the practice profile. Absent in requests started when an
  // approved lawyer still edited these directly: such a request leaves them
  // as they are.
  bio?: string | null;
  yearsOfExperience?: number | null;
  lawFirm?: string | null;
  province?: string | null;
  // With the names, so the request reads the same if an area is renamed.
  practiceAreas?: { id: number; name: string; nameEn: string }[];
  // Active documents this request replaces: marked superseded (not deleted)
  // on approval. New documents are the rows proposed by this request.
  supersedeDocumentIds: number[];
  // Same for education and work entries: an edit is the old entry here plus
  // a new one proposed by the request.
  supersedeExperienceIds: number[];
}

// One row per submission. At most one open (draft or pending) row per
// profile (UQ_LawyerVerificationRequests_one_open).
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

  @Column({
    type: 'enum',
    enum: VerificationRequestType,
    enumName: 'lawyerverificationrequests_type_enum',
    default: VerificationRequestType.INITIAL,
  })
  type: VerificationRequestType;

  // The live profile at submission time — for an update request, this is
  // where the previous license number / bar association stay recorded.
  @Column({ type: 'jsonb' })
  snapshot: LawyerProfileSnapshot;

  // Only on UPDATE requests.
  @Column({ type: 'jsonb', nullable: true })
  proposedChanges: ProposedCredentialChanges | null;

  // Documents an UPDATE request adds (pending until it's approved).
  @OneToMany(() => LawyerDocument, (document) => document.proposedByRequest)
  proposedDocuments: LawyerDocument[];

  // Documents an approved UPDATE request replaced.
  @OneToMany(() => LawyerDocument, (document) => document.supersededByRequest)
  supersededDocuments: LawyerDocument[];

  // Education and work entries an UPDATE request adds, and the ones an
  // approved one removed — same as the documents above.
  @OneToMany(
    () => LawyerExperience,
    (experience) => experience.proposedByRequest,
  )
  proposedExperiences: LawyerExperience[];

  @OneToMany(
    () => LawyerExperience,
    (experience) => experience.supersededByRequest,
  )
  supersededExperiences: LawyerExperience[];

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
