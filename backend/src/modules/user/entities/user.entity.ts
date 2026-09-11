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

  // Trỏ tới object trong MinIO (prefix "avatars/") — xem MinioService cho
  // cách dựng URL public từ key này. null = chưa upload avatar, FE hiện chữ
  // cái đầu tên thay thế.
  @Column({ type: 'varchar', nullable: true })
  avatarObjectKey: string | null;

  // KHÔNG phải cột DB (không có @Column) — UserService.withAvatarUrl() tự
  // gắn giá trị này (dựng từ avatarObjectKey, trỏ vào AvatarPublicController
  // ở domain Backend) trước khi trả về response, để FE dùng thẳng URL thay
  // vì tự ráp từ object key.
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
