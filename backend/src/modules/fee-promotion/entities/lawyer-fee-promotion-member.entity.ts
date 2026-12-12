import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { LawyerProfile } from '../../lawyer/entities/lawyer-profile.entity';
import { LawyerFeePromotion } from './lawyer-fee-promotion.entity';

// A lawyer in a fee programme (accountant-voucher.md § B8 L2). Only
// members get its fee. A list programme's are written when it is created,
// the others' by FeePromotionNoticeService once it runs. Each …SentAt
// marks one notice, so the every-minute job never sends it twice.
@Entity('LawyerFeePromotionMembers')
export class LawyerFeePromotionMember {
  @PrimaryColumn()
  promotionId: number;

  @PrimaryColumn()
  lawyerProfileId: number;

  @ManyToOne(() => LawyerFeePromotion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'promotionId' })
  promotion?: LawyerFeePromotion;

  @ManyToOne(() => LawyerProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lawyerProfileId' })
  lawyerProfile?: LawyerProfile;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  joinedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  joinedSentAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  endingSentAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  endedSentAt: Date | null;
}
