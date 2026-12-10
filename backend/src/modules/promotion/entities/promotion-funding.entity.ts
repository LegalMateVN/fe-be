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
import {
  PromotionFundingSource,
  PromotionFundingStatus,
} from '../enums/promotion.enums';

// Money put into the promotion fund (accountant-voucher.md § B2, B3): paid
// in through PayOS (waits like a top-up until PayOS confirms), recorded
// after a bank transfer, or moved from the fees already earned.
@Entity('PromotionFundings')
export class PromotionFunding {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    type: 'enum',
    enum: PromotionFundingSource,
    enumName: 'promotionfundings_source_enum',
  })
  source: PromotionFundingSource;

  @Column({ type: 'bigint', transformer: numericTransformer })
  amount: number;

  @Column({
    type: 'enum',
    enum: PromotionFundingStatus,
    enumName: 'promotionfundings_status_enum',
    default: PromotionFundingStatus.PENDING,
  })
  status: PromotionFundingStatus;

  // ── PayOS only ─────────────────────────────────────────────────────────
  // The order code sent to PayOS; shares PayOS's number space with the
  // top-ups, which is why a webhook is matched against both.
  @Column({
    type: 'bigint',
    nullable: true,
    unique: true,
    transformer: numericTransformer,
  })
  orderCode: number | null;

  @Column({ type: 'varchar', length: 1024, nullable: true })
  checkoutUrl: string | null;

  // PayOS's latest answer, kept as it is for support.
  @Column({ type: 'jsonb', nullable: true })
  providerPayload: Record<string, unknown> | null;

  @Column({ type: 'timestamptz', nullable: true })
  expiresAt: Date | null;

  // ── By hand ────────────────────────────────────────────────────────────
  // The bank's transaction reference for a recorded transfer.
  @Column({ type: 'varchar', length: 255, nullable: true })
  bankReference: string | null;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @Column()
  createdById: number;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'createdById' })
  createdBy: User;

  @Column({ type: 'timestamptz', nullable: true })
  paidAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
