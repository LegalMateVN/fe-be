import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';

@Entity('ChatSessions')
export class ChatSession {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ default: 'Cuộc trò chuyện mới' })
  title: string;

  @Column({ default: false })
  isPinned: boolean;

  // Tổng token cộng dồn của cả phiên chat (cả pipeline AI: intent guard,
  // viết lại câu hỏi, sinh câu trả lời — không tính embedding vì Gemini
  // không trả token count cho bước đó). Cập nhật qua addTokenUsage(), không
  // qua updateSession()/save() thường để không vô tình bump updatedAt.
  @Column({ type: 'int', default: 0 })
  totalPromptTokens: number;

  @Column({ type: 'int', default: 0 })
  totalAnswerTokens: number;

  // Token model dùng để "suy nghĩ" nội bộ (Gemini thinking_config) — tách
  // riêng khỏi totalAnswerTokens, xem TokenUsage (chat-message.schema.ts).
  @Column({ type: 'int', default: 0 })
  totalThinkingTokens: number;

  @Column({ type: 'int', default: 0 })
  totalTokens: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => User, (user) => user.sessions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;
}
