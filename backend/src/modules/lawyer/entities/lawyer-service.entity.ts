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
import { PracticeArea } from '../../practice-area/entities/practice-area.entity';
import { LawyerProfile } from './lawyer-profile.entity';

// A consultation package a lawyer offers. Consultations copy its name and
// price at hire time, so editing a service never changes past ones; once
// booked, a service is deactivated (isActive) rather than deleted.
@Entity('LawyerServices')
export class LawyerService {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  lawyerProfileId: number;

  @ManyToOne(() => LawyerProfile, (profile) => profile.services, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'lawyerProfileId' })
  lawyerProfile: LawyerProfile;

  @Column()
  practiceAreaId: number;

  @ManyToOne(() => PracticeArea, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'practiceAreaId' })
  practiceArea: PracticeArea;

  @Column()
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  // Whether this service may be held as a call. Chat needs no flag: every
  // consultation has its room (§3.2), so the client can always write.
  @Column({ default: false })
  allowsCall: boolean;

  // A multiple of PlatformSettings.slotStepMinutes (checked in code, since
  // admins can change the step).
  @Column({ type: 'int' })
  durationMinutes: number;

  // VND.
  @Column({ type: 'bigint', transformer: numericTransformer })
  price: number;

  @Column({ default: true })
  allowScheduled: boolean;

  @Column({ default: false })
  allowInstant: boolean;

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
