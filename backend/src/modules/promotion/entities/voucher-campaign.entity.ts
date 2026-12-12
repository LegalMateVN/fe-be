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
  VoucherAppliesTo,
  VoucherCampaignStatus,
  VoucherDiscountType,
} from '../enums/promotion.enums';

// A client voucher campaign (accountant-voucher.md § B3, B4): what the
// voucher takes off, for whom, how many times and with how much money. The
// admin writes it, the accountant approves its budget against money the
// promotion fund really holds. usedCount / spentAmount only ever change
// through VoucherCampaignService.consumeBudget / releaseBudget.
@Entity('VoucherCampaigns')
export class VoucherCampaign {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  // Typed in by clients (e.g. LEGAL50K); null for a campaign only handed
  // out to chosen clients (V2).
  @Column({ type: 'varchar', length: 32, nullable: true, unique: true })
  code: string | null;

  @Column({
    type: 'enum',
    enum: VoucherDiscountType,
    enumName: 'vouchercampaigns_discounttype_enum',
  })
  discountType: VoucherDiscountType;

  // A percentage (1..50) or VND, by discountType.
  @Column({ type: 'bigint', transformer: numericTransformer })
  discountValue: number;

  // The most a percent discount takes off, VND.
  @Column({
    type: 'bigint',
    nullable: true,
    transformer: numericTransformer,
  })
  maxDiscount: number | null;

  // The cheapest service it applies to, VND.
  @Column({ type: 'bigint', default: 0, transformer: numericTransformer })
  minPrice: number;

  // The discount never exceeds the platform's fee on the session (§ B2
  // layer 3). Only the accountant can approve a campaign without it.
  @Column({ type: 'boolean', default: true })
  capAtPlatformFee: boolean;

  @Column({
    type: 'enum',
    enum: VoucherAppliesTo,
    enumName: 'vouchercampaigns_appliesto_enum',
    default: VoucherAppliesTo.ALL,
  })
  appliesTo: VoucherAppliesTo;

  @Column({ type: 'boolean', default: false })
  firstBookingOnly: boolean;

  @Column({ type: 'int' })
  quota: number;

  // VND the fund may spend on it, promised when the accountant approves.
  @Column({ type: 'bigint', transformer: numericTransformer })
  budget: number;

  @Column({ type: 'int', default: 0 })
  usedCount: number;

  @Column({ type: 'bigint', default: 0, transformer: numericTransformer })
  spentAmount: number;

  @Column({ type: 'timestamptz' })
  startsAt: Date;

  @Column({ type: 'timestamptz' })
  endsAt: Date;

  @Column({
    type: 'enum',
    enum: VoucherCampaignStatus,
    enumName: 'vouchercampaigns_status_enum',
    default: VoucherCampaignStatus.DRAFT,
  })
  status: VoucherCampaignStatus;

  // The accountant's reason, kept until the admin submits it again.
  @Column({ type: 'text', nullable: true })
  rejectReason: string | null;

  @Column()
  createdById: number;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'createdById' })
  createdBy: User;

  @Column({ type: 'int', nullable: true })
  approvedById: number | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'approvedById' })
  approvedBy: User | null;

  @Column({ type: 'timestamptz', nullable: true })
  approvedAt: Date | null;

  // Null when it ended on its own (time up, quota used).
  @Column({ type: 'int', nullable: true })
  endedById: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  endedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
