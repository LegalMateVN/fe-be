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
import { PayoutBatchStatus, PayoutMethod } from '../enums/withdrawal.enums';

// Withdrawals the accountant paid out together (accountant-voucher.md § A4),
// so they can be printed on one statement for the admin to sign. A request
// points at the batch of its latest payout attempt (payoutBatchId); the
// count and total here are what was sent when the batch was made.
@Entity('PayoutBatches')
export class PayoutBatch {
  @PrimaryGeneratedColumn()
  id: number;

  // LMB<yyMMdd>-<nn>, the day in Vietnam time: what the statement and the
  // accountant's notes refer to.
  @Column({ type: 'varchar', length: 32, unique: true })
  code: string;

  @Column({
    type: 'enum',
    enum: PayoutMethod,
    enumName: 'payoutbatches_method_enum',
  })
  method: PayoutMethod;

  @Column({
    type: 'enum',
    enum: PayoutBatchStatus,
    enumName: 'payoutbatches_status_enum',
    default: PayoutBatchStatus.OPEN,
  })
  status: PayoutBatchStatus;

  @Column({ type: 'int', default: 0 })
  itemCount: number;

  // VND, what the owners receive plus any withdrawal fee.
  @Column({ type: 'bigint', default: 0, transformer: numericTransformer })
  totalAmount: number;

  // The bank's reference for a batch paid by hand in one transfer (K4).
  @Column({ type: 'varchar', length: 255, nullable: true })
  bankReference: string | null;

  @Column()
  createdById: number;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'createdById' })
  createdBy: User;

  @Column({ type: 'int', nullable: true })
  confirmedById: number | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'confirmedById' })
  confirmedBy: User | null;

  @Column({ type: 'timestamptz', nullable: true })
  confirmedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
