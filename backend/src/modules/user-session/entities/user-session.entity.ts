import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

// Where a session was opened (keycloak-auth.md, "Một phiên cho mỗi loại
// thiết bị"). Only these two are limited to one each; scripts, Swagger and
// the e2e suite sign in as neither and get no row.
export enum SessionKind {
  WEB = 'web',
  APP = 'app',
}

export enum SessionEndReason {
  // The same account signed in on another device of the same kind.
  REPLACED = 'replaced',
  LOGOUT = 'logout',
  // A password change or reset signed the other devices out.
  PASSWORD = 'password',
}

// One Keycloak session the web app or the mobile app opened
// (UserSessionService). Ended rows stay: they are how a token of a replaced
// session is told apart from one that never had a row.
@Entity('UserSessions')
export class UserSession {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  // The "sid" claim of the session's tokens.
  @Column({ type: 'varchar', length: 64, unique: true })
  sessionId: string;

  @Column({ type: 'varchar', length: 8 })
  kind: SessionKind;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  endedAt: Date | null;

  @Column({ type: 'varchar', length: 16, nullable: true })
  endedReason: SessionEndReason | null;
}
