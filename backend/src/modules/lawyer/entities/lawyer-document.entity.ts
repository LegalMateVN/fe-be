import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import {
  LawyerDocumentStatus,
  LawyerDocumentType,
} from '../enums/lawyer.enums';
import { LawyerProfile } from './lawyer-profile.entity';
import { LawyerVerificationRequest } from './lawyer-verification-request.entity';

// A credential file in MinIO under LAWYER_DOCUMENT_PREFIX — private (no
// bucket policy), served only through a short-lived signed URL to the
// lawyer who owns it or an admin. objectKey never leaves the backend.
@Entity('LawyerDocuments')
export class LawyerDocument {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  lawyerProfileId: number;

  @ManyToOne(() => LawyerProfile, (profile) => profile.documents, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'lawyerProfileId' })
  lawyerProfile: LawyerProfile;

  @Column({
    type: 'enum',
    enum: LawyerDocumentStatus,
    enumName: 'lawyerdocuments_status_enum',
    default: LawyerDocumentStatus.ACTIVE,
  })
  status: LawyerDocumentStatus;

  // The credential update request that proposed this document (null for
  // documents uploaded before the first approval). Kept after approval, so
  // the request still shows what it added.
  @Column({ type: 'int', nullable: true })
  proposedByRequestId: number | null;

  @ManyToOne(
    () => LawyerVerificationRequest,
    (request) => request.proposedDocuments,
    {
      onDelete: 'SET NULL',
      nullable: true,
    },
  )
  @JoinColumn({ name: 'proposedByRequestId' })
  proposedByRequest: LawyerVerificationRequest | null;

  // Set when an approved credential update replaced this document.
  @Column({ type: 'int', nullable: true })
  supersededByRequestId: number | null;

  @ManyToOne(
    () => LawyerVerificationRequest,
    (request) => request.supersededDocuments,
    {
      onDelete: 'SET NULL',
      nullable: true,
    },
  )
  @JoinColumn({ name: 'supersededByRequestId' })
  supersededByRequest: LawyerVerificationRequest | null;

  @Column({ type: 'timestamptz', nullable: true })
  supersededAt: Date | null;

  @Column({
    type: 'enum',
    enum: LawyerDocumentType,
    enumName: 'lawyerdocuments_type_enum',
  })
  type: LawyerDocumentType;

  @Column({ unique: true })
  objectKey: string;

  @Column()
  fileName: string;

  @Column()
  mimeType: string;

  @Column({ type: 'int' })
  size: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
