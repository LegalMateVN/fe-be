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
import { User } from '../../user/entities/user.entity';
import { WithdrawalStatus } from '../enums/withdrawal.enums';
import { BankAccount } from './bank-account.entity';

// Money the owner asked to be paid out. While it is pending the amount sits
// in ESCROW, so it can neither be spent nor withdrawn twice; the transfer
// itself happens at the bank, outside the system, and the admin records it
// here with payoutReference.
@Entity('WithdrawalRequests')
export class WithdrawalRequest {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'userId' })
  user: User;

  // Null once the owner's account was anonymized and their bank details
  // deleted; bankSnapshot still says where the money went.
  @Column({ type: 'int', nullable: true })
  bankAccountId: number | null;

  @ManyToOne(() => BankAccount, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'bankAccountId' })
  bankAccount: BankAccount | null;

  // VND. What the owner receives; feeAmount is taken on top of it.
  @Column({ type: 'bigint', transformer: numericTransformer })
  amount: number;

  // Always 0 for now (phase2-data-model.md §3.3); the column is here so
  // charging a fee later needs no migration.
  @Column({ type: 'bigint', default: 0, transformer: numericTransformer })
  feeAmount: number;

  // The bank details as they were when the request was made.
  @Column({ type: 'jsonb' })
  bankSnapshot: BankSnapshot;

  @Column({
    type: 'enum',
    enum: WithdrawalStatus,
    enumName: 'withdrawalrequests_status_enum',
    default: WithdrawalStatus.PENDING,
  })
  status: WithdrawalStatus;

  // The bank's transaction reference, typed in by the admin who paid it.
  @Column({ type: 'varchar', length: 255, nullable: true })
  payoutReference: string | null;

  // Why it was rejected; shown to the owner.
  @Column({ type: 'text', nullable: true })
  adminNote: string | null;

  @Column({ type: 'int', nullable: true })
  processedById: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  processedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

export interface BankSnapshot {
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
}
