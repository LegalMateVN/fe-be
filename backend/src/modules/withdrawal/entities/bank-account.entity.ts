import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';

// Where a user wants their withdrawals paid. Soft-deleted: a past
// WithdrawalRequest still points here, and its bankSnapshot keeps what the
// admin was actually told to transfer to.
@Entity('BankAccounts')
export class BankAccount {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'userId' })
  user: User;

  // The bank's short code as the frontend's bank list knows it, e.g. 'VCB'.
  @Column({ type: 'varchar', length: 20 })
  bankCode: string;

  @Column({ type: 'varchar', length: 255 })
  bankName: string;

  @Column({ type: 'varchar', length: 32 })
  accountNumber: string;

  @Column({ type: 'varchar', length: 255 })
  accountHolderName: string;

  // At most one per owner (UQ_BankAccounts_one_default); preselected on the
  // withdrawal form.
  @Column({ type: 'boolean', default: false })
  isDefault: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ type: 'timestamptz' })
  deletedAt: Date | null;
}
