import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PaymentProvider, TopupStatus } from '../enums/topup.enums';

// One attempt to top up a wallet through a gateway (see TopupService).
@Entity('TopupOrders')
export class TopupOrder {
  @PrimaryGeneratedColumn()
  id: number;

  // The order's id at the gateway (PayOS orderCode; MoMo orderId is derived
  // from it, see momoOrderId).
  @Column({ type: 'bigint', unique: true, transformer: numericTransformer })
  orderCode: number;

  @Column({
    type: 'enum',
    enum: PaymentProvider,
    enumName: 'topuporders_provider_enum',
  })
  provider: PaymentProvider;

  @Column()
  userId: number;

  // VND.
  @Column({ type: 'bigint', transformer: numericTransformer })
  amount: number;

  @Column({
    type: 'enum',
    enum: TopupStatus,
    enumName: 'topuporders_status_enum',
    default: TopupStatus.PENDING,
  })
  status: TopupStatus;

  // Where the user pays; null until the gateway created the link.
  @Column({ type: 'varchar', nullable: true })
  checkoutUrl: string | null;

  // PayOS transaction reference / MoMo transId, once paid.
  @Column({ type: 'varchar', nullable: true })
  providerTransactionId: string | null;

  // The gateway's last answer about this order, kept for support.
  @Column({ type: 'jsonb', nullable: true })
  providerPayload: Record<string, unknown> | null;

  // After this the gateway no longer accepts payment (see
  // PaymentGateway.linkLifetimeMinutes).
  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  paidAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
