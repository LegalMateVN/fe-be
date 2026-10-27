import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Consultation } from '../../consultation/entities/consultation.entity';
import { LawyerProfile } from '../../lawyer/entities/lawyer-profile.entity';
import { User } from '../../user/entities/user.entity';
import { ReportCategory, ReportStatus } from '../enums/report.enums';

// A client's report about the lawyer of one of their consultations, or —
// category dispute_refund — their dispute of it (phase2-data-model.md §3.2,
// §6). lawyerProfileId is the consultation's, copied so a lawyer's reports
// are listed without a join.
@Entity('Reports')
export class Report {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  reporterId: number;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'reporterId' })
  reporter: User;

  @Column()
  lawyerProfileId: number;

  @ManyToOne(() => LawyerProfile, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'lawyerProfileId' })
  lawyerProfile: LawyerProfile;

  @Column()
  consultationId: number;

  @ManyToOne(() => Consultation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'consultationId' })
  consultation: Consultation;

  @Column({
    type: 'enum',
    enum: ReportCategory,
    enumName: 'reports_category_enum',
  })
  category: ReportCategory;

  @Column({ type: 'text' })
  description: string;

  @Column({
    type: 'enum',
    enum: ReportStatus,
    enumName: 'reports_status_enum',
    default: ReportStatus.OPEN,
  })
  status: ReportStatus;

  // The admin's answer, shown to the reporter (and, for a dispute, to the
  // lawyer).
  @Column({ type: 'text', nullable: true })
  adminNote: string | null;

  // VND a decided dispute paid back to the client.
  @Column({
    type: 'bigint',
    nullable: true,
    transformer: numericTransformer,
  })
  refundAmount: number | null;

  @Column({ type: 'int', nullable: true })
  resolvedById: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
