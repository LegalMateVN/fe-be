import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Consultation } from '../../consultation/entities/consultation.entity';
import { LawyerProfile } from '../../lawyer/entities/lawyer-profile.entity';
import { User } from '../../user/entities/user.entity';

// One per completed consultation. userId / lawyerProfileId are copies of
// the consultation's, so a lawyer's reviews are listed without a join.
// LawyerProfiles.avgRating / reviewCount are the totals of visible rows.
@Entity('Reviews')
export class Review {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  consultationId: number;

  @OneToOne(() => Consultation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'consultationId' })
  consultation: Consultation;

  @Column()
  userId: number;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  lawyerProfileId: number;

  @ManyToOne(() => LawyerProfile, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'lawyerProfileId' })
  lawyerProfile: LawyerProfile;

  // 1..5 (CHECK in the migration).
  @Column({ type: 'smallint' })
  rating: number;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  // The reviewer's name is left out of the public profile.
  @Column({ default: false })
  isAnonymous: boolean;

  // Hidden by an admin (abuse, spam); left out of the profile and totals.
  @Column({ default: false })
  isHidden: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
