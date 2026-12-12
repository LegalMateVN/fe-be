import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

// Single-row table (id is always 1, see CreatePlatformSettingsTable) — every
// business parameter admins can tune without a redeploy. Read live on each
// use (no caching), like GeminiProviderSettings, so a change applies to the
// very next request. Amounts are VND integers.
@Entity('PlatformSettings')
export class PlatformSetting {
  @PrimaryColumn()
  id: number;

  // Locked into each consultation when it's booked (step 4), so changing it
  // never affects consultations already paid for.
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numericTransformer,
  })
  platformFeePercent: number;

  // A new lawyer's fee for their first newLawyerPromoHours after approval
  // (accountant-voucher.md § B8 L1). Both are copied onto the profile when
  // it is approved; 0 hours turns the promotion off for later approvals.
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: numericTransformer,
  })
  newLawyerFeePercent: number;

  @Column({ type: 'int' })
  newLawyerPromoHours: number;

  @Column({ type: 'bigint', transformer: numericTransformer })
  minServicePrice: number;

  @Column({ type: 'bigint', transformer: numericTransformer })
  maxServicePrice: number;

  @Column({ type: 'int' })
  requestResponseHours: number;

  @Column({ type: 'int' })
  instantResponseSeconds: number;

  @Column({ type: 'int' })
  cancelCutoffMinutes: number;

  @Column({ type: 'int' })
  slotStepMinutes: number;

  @Column({ type: 'int' })
  reminderBeforeMinutes: number;

  @Column({ type: 'int' })
  scheduleHorizonDays: number;

  @Column({ type: 'int' })
  joinEarlyMinutes: number;

  // How long the room stays open after the end time, before messages and
  // calls close (§4, "Kết thúc").
  @Column({ type: 'int' })
  roomGraceMinutes: number;

  // How long into a consultation the lawyer has to turn up (a message, a
  // call) before the client may cancel it with a full refund (§4, "Vắng
  // mặt").
  @Column({ type: 'int' })
  noShowCancelMinutes: number;

  @Column({ type: 'int' })
  earningHoldHours: number;

  @Column({ type: 'bigint', transformer: numericTransformer })
  minWithdrawalAmount: number;

  @Column({ type: 'bigint', transformer: numericTransformer })
  dailyWithdrawalLimit: number;

  @Column({ type: 'int', nullable: true })
  updatedById: number | null;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
