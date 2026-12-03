import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';

export enum PushPlatform {
  ANDROID = 'android',
  IOS = 'ios',
}

// One phone of one account that wants push (phase2-data-model.md §4,
// "Push"). Kept apart from RealtimeDevices on purpose: those lapse when the
// app stops heartbeating, which is exactly when a push is needed.
//
// A token belongs to one install, so it is unique: signing in as someone
// else on the same phone moves it to the new account. Routing state, not a
// record: it goes with the account (CASCADE) and is dropped when FCM says
// the install is gone.
@Entity('PushTokens')
export class PushToken {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'varchar', length: 4096, unique: true })
  token: string;

  @Column({ type: 'varchar', length: 16 })
  platform: PushPlatform;

  // The app's language, for the few words iOS shows by itself.
  @Column({ type: 'varchar', length: 8, default: 'vi' })
  language: string;

  // The Keycloak session ("sid") that registered it: when a sign-in on
  // another phone replaces that session, this phone stops getting the
  // account's push (UserSessionService).
  @Column({ type: 'varchar', length: 64, nullable: true })
  sessionId: string | null;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  lastSeenAt: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
