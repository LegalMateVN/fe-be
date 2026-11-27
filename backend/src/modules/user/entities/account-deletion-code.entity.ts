import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

// A one-time code mailed to an account that has no password (made through
// Google) so it can confirm its own deletion (AccountDeletionCodeService).
// Only the latest unused one of an owner counts; asking for a new one
// retires the rest.
@Entity('AccountDeletionCodes')
export class AccountDeletionCode {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  // sha256 of "<id>:<code>".
  @Column({ type: 'varchar', length: 64 })
  codeHash: string;

  // Wrong codes typed so far.
  @Column({ type: 'int', default: 0 })
  attempts: number;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  // Spent on the deletion, or retired by a newer code.
  @Column({ type: 'timestamptz', nullable: true })
  usedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
