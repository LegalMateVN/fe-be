import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ConsultationEventType } from '../enums/consultation.enums';
import { Consultation } from './consultation.entity';

export type ConsultationEventMetadata = Record<string, string | number | null>;

// Write-once log of a consultation: status changes now, joins/leaves and
// calls with the realtime steps. Evidence for no-show checks and disputes,
// so rows are only ever inserted.
@Entity('ConsultationEvents')
export class ConsultationEvent {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  consultationId: number;

  @ManyToOne(() => Consultation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'consultationId' })
  consultation: Consultation;

  @Column({ type: 'varchar' })
  type: ConsultationEventType;

  // null when the system acted (cron).
  @Column({ type: 'int', nullable: true })
  actorId: number | null;

  @Column({ type: 'jsonb', default: {} })
  metadata: ConsultationEventMetadata;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
