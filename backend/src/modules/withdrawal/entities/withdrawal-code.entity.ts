import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { numericTransformer } from 'src/common/transformers/numeric.transformer';

// A one-time code mailed before a withdrawal (WithdrawalCodeService). Only
// the latest unused one of an owner counts; asking for a new one retires
// the rest.
@Entity('WithdrawalCodes')
export class WithdrawalCode {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  // The request the code may approve: this account, this amount.
  @Column()
  bankAccountId: number;

  @Column({ type: 'bigint', transformer: numericTransformer })
  amount: number;

  // sha256 of "<id>:<code>".
  @Column({ type: 'varchar', length: 64 })
  codeHash: string;

  // Wrong codes typed so far.
  @Column({ type: 'int', default: 0 })
  attempts: number;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  // Spent on a request, or retired by a newer code.
  @Column({ type: 'timestamptz', nullable: true })
  usedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
