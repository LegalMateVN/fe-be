import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PracticeArea } from '../../practice-area/entities/practice-area.entity';
import { User } from '../../user/entities/user.entity';
import { FeePromotionAudience } from '../enums/fee-promotion.enums';

// A fee programme an admin runs for chosen lawyers (accountant-voucher.md
// § B8 L2): a lower platform fee for a while, for every lawyer, those of
// some practice areas, or a list. A lawyer in several running ones is
// charged the lowest, never a sum. Nothing here moves money: only the
// percent copied onto a consultation at hire time changes.
@Entity('LawyerFeePromotions')
export class LawyerFeePromotion {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 160 })
  name: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  description: string | null;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numericTransformer,
  })
  feePercent: number;

  @Column({ type: 'timestamptz' })
  startsAt: Date;

  @Column({ type: 'timestamptz' })
  endsAt: Date;

  @Column({
    type: 'enum',
    enum: FeePromotionAudience,
    enumName: 'lawyerfeepromotions_audience_enum',
  })
  audience: FeePromotionAudience;

  @ManyToMany(() => PracticeArea)
  @JoinTable({
    name: 'LawyerFeePromotionPracticeAreas',
    joinColumn: { name: 'promotionId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'practiceAreaId', referencedColumnName: 'id' },
  })
  practiceAreas?: PracticeArea[];

  // Null = no limit.
  @Column({ type: 'int', nullable: true })
  maxConsultationsPerLawyer: number | null;

  @Column()
  createdById: number;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'createdById' })
  createdBy?: User;

  // Set when an admin ends it before endsAt (or calls it off before it
  // starts).
  @Column({ type: 'timestamptz', nullable: true })
  endedAt: Date | null;

  @Column({ type: 'int', nullable: true })
  endedById: number | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'endedById' })
  endedBy?: User | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
