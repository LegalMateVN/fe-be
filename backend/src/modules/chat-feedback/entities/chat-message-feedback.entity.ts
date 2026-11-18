import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ChatSession } from '../../chat-session/entities/chat-session.entity';
import { User } from '../../user/entities/user.entity';

export enum FeedbackRating {
  UP = 'up',
  DOWN = 'down',
}

// Preset reasons offered under 👎 (the FE shows them as chips). Free text
// goes in `reason`, with or without a preset.
export enum FeedbackReasonCode {
  WRONG = 'wrong',
  OUTDATED = 'outdated',
  INCOMPLETE = 'incomplete',
  OFF_TOPIC = 'off_topic',
  HARD_TO_READ = 'hard_to_read',
  OTHER = 'other',
}

// One user's 👍/👎 on one AI answer. The answer itself lives in Mongo
// (ChatMessage), so messageId is its ObjectId as text, not a foreign key.
// Rating again updates the row; clearing the rating deletes it. Removed
// with the chat session or the user (FK cascade).
@Entity('ChatMessageFeedback')
@Index('IDX_ChatMessageFeedback_message_user', ['messageId', 'userId'], {
  unique: true,
})
@Index('IDX_ChatMessageFeedback_rating_updated', ['rating', 'updatedAt'])
export class ChatMessageFeedback {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 24 })
  messageId: string;

  @Column({ type: 'int' })
  sessionId: number;

  @Column({ type: 'int' })
  userId: number;

  @Column({ type: 'enum', enum: FeedbackRating })
  rating: FeedbackRating;

  @Column({ type: 'varchar', length: 32, nullable: true })
  reasonCode: FeedbackReasonCode | null;

  @Column({ type: 'text', nullable: true })
  reason: string | null;

  // The AI service's request_id of this answer (ChatMessage.requestId),
  // copied so an admin can look the turn up in node_metrics.jsonl and the
  // AI logs. Null for answers saved before the backend stored it.
  @Column({ type: 'varchar', length: 64, nullable: true })
  requestId: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => ChatSession, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'sessionId' })
  session: ChatSession;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;
}
