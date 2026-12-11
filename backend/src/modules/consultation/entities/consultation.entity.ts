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
import { Conversation } from '../../conversation/entities/conversation.entity';
import { LawyerFeePromotion } from '../../fee-promotion/entities/lawyer-fee-promotion.entity';
import { LawyerProfile } from '../../lawyer/entities/lawyer-profile.entity';
import { LawyerService } from '../../lawyer/entities/lawyer-service.entity';
import { ConsultationChannel } from '../enums/consultation.enums';
import { UserVoucher } from '../../promotion/entities/user-voucher.entity';
import { User } from '../../user/entities/user.entity';
import {
  ConsultationMode,
  ConsultationStatus,
  SettlementStatus,
} from '../enums/consultation.enums';

// One hire of a lawyer's service, scheduled or instant. Name, price and the
// fee split are copied at hire time. Live rows (requested / confirmed /
// in_progress) can't overlap in time for the same lawyer or the same user
// — enforced by EX_Consultations_lawyer_time / _user_time.
@Entity('Consultations')
export class Consultation {
  @PrimaryGeneratedColumn()
  id: number;

  // Used in URLs instead of the sequential id.
  @Column({ type: 'uuid', unique: true, default: () => 'gen_random_uuid()' })
  slug: string;

  @Column()
  userId: number;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  lawyerProfileId: number;

  @ManyToOne(() => LawyerProfile, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'lawyerProfileId' })
  lawyerProfile: LawyerProfile;

  @Column()
  serviceId: number;

  // The pair's chat thread (phase2-data-model.md §3.2). Nullable only for
  // rows booked before step 6; every new booking gets one.
  @Column({ type: 'int', nullable: true })
  conversationId: number | null;

  @ManyToOne(() => Conversation, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'conversationId' })
  conversation: Conversation | null;

  @ManyToOne(() => LawyerService, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'serviceId' })
  service: LawyerService;

  @Column({
    type: 'enum',
    enum: ConsultationMode,
    enumName: 'consultations_mode_enum',
  })
  mode: ConsultationMode;

  @Column({
    type: 'enum',
    enum: ConsultationChannel,
    enumName: 'consultations_channel_enum',
  })
  channel: ConsultationChannel;

  // Instant consultations: the moment the lawyer accepted.
  @Column({ type: 'timestamptz' })
  startAt: Date;

  @Column({ type: 'timestamptz' })
  endAt: Date;

  @Column({ type: 'timestamptz' })
  respondBy: Date;

  @Column({ type: 'text' })
  problemDescription: string;

  @Column()
  serviceName: string;

  // VND, all copied at hire time; platformFee + lawyerEarning = price
  // (CHK_Consultations_split).
  @Column({ type: 'bigint', transformer: numericTransformer })
  price: number;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numericTransformer,
  })
  platformFeePercent: number;

  // The standard fee when the client hired. Higher than platformFeePercent
  // only while a fee promotion applied (accountant-voucher.md § B8: the
  // new-lawyer fee or a fee programme); the difference is what the
  // platform gave up.
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numericTransformer,
  })
  standardFeePercent: number;

  // The fee programme it was hired at (§ B8 L2), null for the standard fee
  // or the new-lawyer fee.
  @Column({ type: 'int', nullable: true })
  feePromotionId: number | null;

  @ManyToOne(() => LawyerFeePromotion, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'feePromotionId' })
  feePromotion?: LawyerFeePromotion | null;

  @Column({ type: 'bigint', transformer: numericTransformer })
  platformFee: number;

  @Column({ type: 'bigint', transformer: numericTransformer })
  lawyerEarning: number;

  // The client's voucher spent on it (accountant-voucher.md § B4, V3).
  // Kept as a record after a refund gives the voucher back.
  @Column({ type: 'int', nullable: true })
  userVoucherId: number | null;

  @ManyToOne(() => UserVoucher, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'userVoucherId' })
  userVoucher?: UserVoucher | null;

  // VND the voucher took off, worked out at hire time; the PROMOTION fund
  // paid it into ESCROW. The client paid price − discountAmount
  // (paidAmountOf), and the fee split above is still on the full price.
  @Column({ type: 'bigint', default: 0, transformer: numericTransformer })
  discountAmount: number;

  @Column({
    type: 'enum',
    enum: ConsultationStatus,
    enumName: 'consultations_status_enum',
    default: ConsultationStatus.REQUESTED,
  })
  status: ConsultationStatus;

  // Where the money is; moves with WalletService's consultation methods in
  // the same transaction as the status change.
  @Column({
    type: 'enum',
    enum: SettlementStatus,
    enumName: 'consultations_settlementstatus_enum',
  })
  settlementStatus: SettlementStatus;

  // When a released earning becomes withdrawable (completedAt +
  // earningHoldHours); null until released.
  @Column({ type: 'timestamptz', nullable: true })
  settleAt: Date | null;

  // The lawyer's written outcome, required before a consultation can be
  // completed (phase2-data-model.md §2).
  @Column({ type: 'text', nullable: true })
  summary: string | null;

  @Column({ type: 'text', nullable: true })
  legalBasis: string | null;

  @Column({ type: 'text', nullable: true })
  recommendations: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  summarySubmittedAt: Date | null;

  @Column({ type: 'int', nullable: true })
  cancelledById: number | null;

  @Column({ type: 'text', nullable: true })
  cancelReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  // When the status last changed (set with every STATUS_CHANGED event):
  // what the "past" tabs sort by, so what just ended comes first. Not
  // updatedAt, which the settlement cron also bumps days later.
  @Column({ type: 'timestamptz', default: () => 'now()' })
  statusChangedAt: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

// What the client paid for it: the price, less a voucher's discount.
export function paidAmountOf(
  consultation: Pick<Consultation, 'price' | 'discountAmount'>,
): number {
  return consultation.price - (consultation.discountAmount ?? 0);
}
