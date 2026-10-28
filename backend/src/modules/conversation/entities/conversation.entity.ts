import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { LawyerProfile } from '../../lawyer/entities/lawyer-profile.entity';
import { User } from '../../user/entities/user.entity';

// One message thread per (client, lawyer) pair, kept across every
// consultation they ever had together (phase2-data-model.md §3.2). The
// messages are in MongoDB; this row is what they hang off and what the
// URLs expose.
//
// Both sides are RESTRICT: a thread is evidence in a dispute (§7), so it
// outlives a deleted account instead of being cascaded away.
@Entity('Conversations')
export class Conversation {
  @PrimaryGeneratedColumn()
  id: number;

  // Used in URLs instead of the sequential id.
  @Column({ type: 'uuid', unique: true, default: () => 'gen_random_uuid()' })
  slug: string;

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

  // Null until the first message. Sorts the inbox.
  @Column({ type: 'timestamptz', nullable: true })
  lastMessageAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
