import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

// One staff or system action on money (accountant-voucher.md § A3). Rows
// are only ever inserted: migration 070 puts a trigger on the table that
// refuses UPDATE, DELETE and TRUNCATE. Write through AuditLogService.record,
// inside the action's own transaction.
@Entity('AuditLogs')
export class AuditLog {
  // bigserial, which the pg driver returns as a string.
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: string;

  // Null for the system. No foreign key (see the migration).
  @Column({ type: 'int', nullable: true })
  actorId: number | null;

  // AuditActorRole, copied at the time of the action.
  @Column({ type: 'varchar', length: 32 })
  actorRole: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  actorEmail: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  actorName: string | null;

  // AuditAction.
  @Column({ type: 'varchar', length: 64 })
  action: string;

  // AuditTargetType.
  @Column({ type: 'varchar', length: 32 })
  targetType: string;

  @Column({ type: 'int', nullable: true })
  targetId: number | null;

  // PayoutBatches.id when the action was part of a batch.
  @Column({ type: 'int', nullable: true })
  batchId: number | null;

  // Amounts, state before → after, references, reasons.
  @Column({ type: 'jsonb', default: () => `'{}'::jsonb` })
  data: Record<string, unknown>;

  @Column({ type: 'varchar', length: 64, nullable: true })
  ip: string | null;

  @Column({ type: 'varchar', length: 512, nullable: true })
  userAgent: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
