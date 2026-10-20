import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import {
  BalanceBucket,
  TransactionDirection,
  WalletTransactionType,
} from '../enums/wallet.enums';
import { Wallet } from './wallet.entity';

// One line of the ledger: a change to one bucket of one wallet. A transfer
// writes a debit and a credit with the same groupId and idempotencyKey; a
// movement with an outside party (top-up, payout, admin adjustment) writes a
// single row. Rows are never updated or deleted.
@Entity('WalletTransactions')
export class WalletTransaction {
  @PrimaryGeneratedColumn()
  id: number;

  // Shared by every row of one operation (e.g. a release's lawyer earning and
  // platform fee).
  @Column({ type: 'uuid' })
  groupId: string;

  @Column()
  walletId: number;

  @ManyToOne(() => Wallet, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'walletId' })
  wallet: Wallet;

  @Column({
    type: 'enum',
    enum: TransactionDirection,
    enumName: 'wallettransactions_direction_enum',
  })
  direction: TransactionDirection;

  @Column({
    type: 'enum',
    enum: BalanceBucket,
    enumName: 'wallettransactions_bucket_enum',
  })
  bucket: BalanceBucket;

  @Column({
    type: 'enum',
    enum: WalletTransactionType,
    enumName: 'wallettransactions_type_enum',
  })
  type: WalletTransactionType;

  // VND, always positive; direction says which way it went.
  @Column({ type: 'bigint', transformer: numericTransformer })
  amount: number;

  // The bucket's balance around this row.
  @Column({ type: 'bigint', transformer: numericTransformer })
  balanceBefore: number;

  @Column({ type: 'bigint', transformer: numericTransformer })
  balanceAfter: number;

  // What caused it, e.g. ('consultation', 42).
  @Column({ type: 'varchar', nullable: true })
  refType: string | null;

  @Column({ type: 'int', nullable: true })
  refId: number | null;

  @Column({ type: 'varchar' })
  idempotencyKey: string;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  // The admin behind an adjustment or payout; null for system movements.
  @Column({ type: 'int', nullable: true })
  createdById: number | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
