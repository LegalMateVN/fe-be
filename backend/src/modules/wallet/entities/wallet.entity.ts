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
import { SystemWalletCode } from '../enums/wallet.enums';

// A user's wallet (userId set) or one of the two system wallets (code set) —
// exactly one of the two, see CHK_Wallets_owner. Only WalletService changes
// the balances, always together with the ledger rows that explain them.
@Entity('Wallets')
export class Wallet {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int', nullable: true, unique: true })
  userId: number | null;

  // Null on the system wallets. Only joined where the owner's name is
  // needed (the admin finance screen).
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'userId' })
  user: User | null;

  @Column({ type: 'varchar', nullable: true, unique: true })
  code: SystemWalletCode | null;

  // VND. Spendable and withdrawable.
  @Column({ type: 'bigint', default: 0, transformer: numericTransformer })
  balance: number;

  // VND. A lawyer's earning still inside the dispute window
  // (earningHoldHours); moves to balance when settled.
  @Column({ type: 'bigint', default: 0, transformer: numericTransformer })
  pendingBalance: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
