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
import { PayoutMethod, WithdrawalStatus } from '../enums/withdrawal.enums';
import { BankAccount } from './bank-account.entity';
import { PayoutBatch } from './payout-batch.entity';

// Money the owner asked to be paid out. While it is pending (or out at
// PayOS) the amount sits in ESCROW, so it can neither be spent nor
// withdrawn twice. The transfer itself happens at the bank: either the
// admin makes it and records it here with payoutReference, or PayOS makes
// it for us and the payout columns below say where it got to.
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

  // The bank's transaction reference: typed in by the admin who paid it by
  // hand, or taken from PayOS once it paid it for us.
  @Column({ type: 'varchar', length: 255, nullable: true })
  payoutReference: string | null;

  // ── PayOS Chi hộ (§3.3, "Chi hộ tự động") ───────────────────────────────
  // All null on a withdrawal the admin transferred by hand.

  // PayOS's id for the payout, once it answered with one.
  @Column({ type: 'varchar', length: 64, nullable: true })
  payoutId: string | null;

  // Generated once per request and reused by every retry, so PayOS pays at
  // most once however many times the order is sent.
  @Column({ type: 'uuid', nullable: true })
  payoutIdempotencyKey: string | null;

  // PayOS's own state name, kept as it is so support can read it.
  @Column({ type: 'varchar', length: 32, nullable: true })
  payoutState: string | null;

  // Why the payout failed, for the admin who has to decide what next.
  @Column({ type: 'text', nullable: true })
  payoutError: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  payoutSentAt: Date | null;

  // How the latest payout attempt went out (accountant-voucher.md § A4.5):
  // PayOS, or by hand. Null until someone tries to pay it.
  @Column({
    type: 'enum',
    enum: PayoutMethod,
    enumName: 'withdrawalrequests_payoutmethod_enum',
    nullable: true,
  })
  payoutMethod: PayoutMethod | null;

  // The batch of the latest payout attempt, when it was sent with others.
  @Column({ type: 'int', nullable: true })
  payoutBatchId: number | null;

  @ManyToOne(() => PayoutBatch, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'payoutBatchId' })
  payoutBatch: PayoutBatch | null;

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
