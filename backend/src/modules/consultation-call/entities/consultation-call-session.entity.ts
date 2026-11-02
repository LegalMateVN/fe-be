import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Consultation } from '../../consultation/entities/consultation.entity';
import { CallEndReason } from '../enums/call.enums';

// One call inside a consultation (phase2-data-model.md §4, "Gọi điện
// trong phiên"), including the ones nobody answered.
//
// `startedById` / `endedById` are plain account ids without a relation,
// the same arrangement as ConsultationEvents.actorId: the row is a record
// of the consultation, so §7's account deletion leaves it alone.
@Entity('ConsultationCallSessions')
export class ConsultationCallSession {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  consultationId: number;

  @ManyToOne(() => Consultation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'consultationId' })
  consultation: Consultation;

  // The Agora RTC channel name. A uuid, so it is never guessable from the
  // consultation it belongs to.
  @Column({ type: 'uuid', default: () => 'gen_random_uuid()' })
  roomId: string;

  @Column()
  startedById: number;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  startedAt: Date;

  // Null while it is still ringing, and for good on a call nobody took.
  @Column({ type: 'timestamptz', nullable: true })
  answeredAt: Date | null;

  // Null when the sweep cron closed it rather than a person.
  @Column({ type: 'int', nullable: true })
  endedById: number | null;

  // Null while the call is open — and what the partial unique index uses
  // to allow exactly one open call per consultation.
  @Column({ type: 'timestamptz', nullable: true })
  endedAt: Date | null;

  @Column({ type: 'enum', enum: CallEndReason, nullable: true })
  endReason: CallEndReason | null;

  // How long they actually talked: answeredAt → endedAt, 0 when nobody
  // answered. Evidence for a dispute only; the money is fixed per
  // consultation at hire time (§6).
  @Column({ type: 'int', nullable: true })
  durationSeconds: number | null;
}
