import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { NotificationType } from '../enums/notification-type.enum';

// Flat parameters for the FE's translation template (ids, names, reasons).
export type NotificationData = Record<string, string | number | null>;

// Only `type` + `data` are stored, no rendered title/body — the FE renders
// the text in the viewer's language from its own translations (see
// CreateNotificationsTable1700000000033).
@Entity('Notifications')
export class Notification {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ type: 'varchar' })
  type: NotificationType;

  @Column({ type: 'jsonb', default: {} })
  data: NotificationData;

  @Column({ type: 'timestamptz', nullable: true })
  readAt: Date | null;

  // When the push for it went out (or was skipped as stale): the outbox of
  // PushDispatcherService. Null means not pushed yet.
  @Column({ type: 'timestamptz', nullable: true })
  pushedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
