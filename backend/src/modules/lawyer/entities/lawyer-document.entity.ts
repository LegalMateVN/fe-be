import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { LawyerDocumentType } from '../enums/lawyer.enums';
import { LawyerProfile } from './lawyer-profile.entity';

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
