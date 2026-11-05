import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { LawyerProfile } from './lawyer-profile.entity';

// A free time window the lawyer opens for scheduled consultations — not a
// pre-cut slot. Bookable start times are the window minus live
// consultations, in steps of PlatformSettings.slotStepMinutes. Windows of
// one lawyer never overlap (EX_LawyerAvailabilities_no_overlap).
@Entity('LawyerAvailabilities')
export class LawyerAvailability {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  lawyerProfileId: number;

  @ManyToOne(() => LawyerProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lawyerProfileId' })
  lawyerProfile: LawyerProfile;

  @Column({ type: 'timestamptz' })
  startAt: Date;

  @Column({ type: 'timestamptz' })
  endAt: Date;

  // Closed by the lawyer without deleting it.
  @Column({ default: false })
  isHidden: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
