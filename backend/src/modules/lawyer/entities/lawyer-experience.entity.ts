import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ExperienceType } from '../enums/lawyer.enums';
import { LawyerProfile } from './lawyer-profile.entity';

// Education and work history shown on the public profile.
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

  @Column()
  title: string;

  @Column()
  organization: string;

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
