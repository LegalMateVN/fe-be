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

// What a credential update request would change. The proposed values are
// stored in full (they start as copies of the current ones), so the change
// is whatever differs from the live profile.
export interface ProposedCredentialChanges {
  licenseNumber: string | null;
  barAssociation: string | null;
  // Active documents this request replaces: marked superseded (not deleted)
  // on approval. New documents are the rows proposed by this request.
  supersedeDocumentIds: number[];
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
