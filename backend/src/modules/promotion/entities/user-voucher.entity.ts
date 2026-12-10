import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import {
  UserVoucherSource,
  UserVoucherStatus,
} from '../enums/user-voucher.enums';
import { VoucherCampaign } from './voucher-campaign.entity';

// A voucher in a client's hands (accountant-voucher.md § B3, V2): at most
// one per client per campaign, whether typed in or handed out. What it
// takes off comes from the campaign, worked out again at hire time (V3).
@Entity('UserVouchers')
@Unique('UQ_UserVouchers_campaign_user', ['campaignId', 'userId'])
export class UserVoucher {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  campaignId: number;

  @ManyToOne(() => VoucherCampaign, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'campaignId' })
  campaign: VoucherCampaign;

  @Column()
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({
    type: 'enum',
    enum: UserVoucherStatus,
    enumName: 'uservouchers_status_enum',
    default: UserVoucherStatus.AVAILABLE,
  })
  status: UserVoucherStatus;

  @Column({
    type: 'enum',
    enum: UserVoucherSource,
    enumName: 'uservouchers_source_enum',
  })
  source: UserVoucherSource;

  // The consultation it was spent on (V3); set together with usedAt.
  @Column({ type: 'int', nullable: true })
  consultationId: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  usedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
