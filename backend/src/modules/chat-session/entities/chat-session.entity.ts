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

  // Identifier used in the URL (/sessions/:slug) instead of the
  // auto-incrementing `id` — avoids leaking a user's chat session
  // number/total count into the address bar. Only used on the FE route
  // and the findBySlug() lookup endpoint; every other API/internal
  // relation still uses `id` as before. Generated explicitly in the
  // service (createSession) — the DB default is only for backfilling old
  // data and as a safety net.
  @Column({ type: 'uuid', unique: true, default: () => 'gen_random_uuid()' })
  slug: string;

  @Column({ default: 'Cuộc trò chuyện mới' })
  title: string;

  @Column({ default: false })
  isPinned: boolean;

  // Total accumulated tokens for the whole chat session (across the whole
  // AI pipeline: intent guard, question rewriting, answer generation —
  // excludes embedding since Gemini doesn't return a token count for that
  // step). Updated via addTokenUsage(), not through the regular
  // updateSession()/save() so updatedAt doesn't get bumped accidentally.
  @Column({ type: 'int', default: 0 })
  totalPromptTokens: number;

  @Column({ type: 'int', default: 0 })
  totalAnswerTokens: number;

  // Tokens the model uses to "think" internally (Gemini thinking_config)
  // — split out from totalAnswerTokens, see TokenUsage
  // (chat-message.schema.ts).
  @Column({ type: 'int', default: 0 })
  totalThinkingTokens: number;

  @Column({ type: 'int', default: 0 })
  totalTokens: number;

  // Rolling summary of the older turns of this conversation — internal
  // memory for the AI, never shown to the user. Each question sends it to
  // the AI service with only the recent turns verbatim (see
  // ChatHistoryMemoryService). Updated in the background after an answer
  // once enough turns have left the recent window; null until then.
  // select: false keeps it (and the id below) out of the session lists
  // the FE loads — read them through ChatSessionService.getHistoryMemory.
  @Column({ type: 'text', nullable: true, select: false })
  historySummary: string | null;

  // Mongo _id of the last ChatMessage folded into historySummary. Messages
  // after it are the ones still sent verbatim.
  @Column({ type: 'varchar', length: 24, nullable: true, select: false })
  summarizedUpToMessageId: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => User, (user) => user.sessions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;
}
