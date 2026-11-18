import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PageOptionsDto } from 'src/common/pagination';
import { FeedbackRating } from '../entities/chat-message-feedback.entity';

export class AdminFeedbackQueryDto extends PageOptionsDto {
  @ApiPropertyOptional({
    enum: FeedbackRating,
    description: 'Only 👍 or only 👎. Left out, both.',
  })
  @IsOptional()
  @IsEnum(FeedbackRating)
  rating?: FeedbackRating;
}

export class AdminFeedbackItemDto {
  id: number;
  rating: string;
  reasonCode: string | null;
  reason: string | null;
  requestId: string | null;
  messageId: string;
  sessionId: number;
  user: { id: number; name: string; email: string } | null;
  // The question right before the answer, and the answer itself, read
  // from Mongo. Null when the message is gone (should not happen: deleting
  // a session deletes its feedback too).
  question: string | null;
  answer: string | null;
  answerStatus: string | null;
  answeredAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
