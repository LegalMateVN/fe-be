import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ChatSession } from '../../chat-session/entities/chat-session.entity';
import { Role } from 'src/global/globalEnum';

@Entity('Users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ unique: true })
  email: string;

  @Column()
  phone: string;

  @Exclude()
  @Column({ select: false })
  password: string;

  @Column({ type: 'date' })
  dateOfBirth: Date;

  @Column({ default: true })
  isActive: boolean;

  // Points to an object in MinIO (prefix "avatars/") — see MinioService
  // for how the public URL is built from this key. null = no avatar
  // uploaded yet, the FE shows the name's first letter instead.
  @Column({ type: 'varchar', nullable: true })
  avatarObjectKey: string | null;

  // NOT a DB column (no @Column) — UserService.withAvatarUrl() attaches
  // this value itself (built from avatarObjectKey, pointing to
  // AvatarPublicController on the Backend domain) before returning the
  // response, so the FE can use the URL directly instead of assembling it
  // from the object key itself.
  avatarUrl?: string | null;

  @CreateDateColumn()
  created_At: Date;

  @UpdateDateColumn()
  updated_At: Date;

  @Column({
    type: 'enum',
    enum: Role,
    default: Role.USER,
  })
  role: Role;

  @OneToMany(() => ChatSession, (session) => session.user)
  sessions: ChatSession[];
}
