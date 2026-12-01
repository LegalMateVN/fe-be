import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import {
  FeedbackRating,
  FeedbackReasonCode,
} from '../entities/chat-message-feedback.entity';

export const FEEDBACK_REASON_MAX_LENGTH = 1000;

export class SetFeedbackDto {
  @ApiPropertyOptional({
    enum: FeedbackRating,
    nullable: true,
    description: 'up / down. null clears the rating.',
  })
  @ValidateIf((_, value) => value !== null)
  @IsEnum(FeedbackRating)
  rating: FeedbackRating | null;

  @ApiPropertyOptional({
    enum: FeedbackReasonCode,
    nullable: true,
    description: 'Preset reason, only kept with rating=down.',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsEnum(FeedbackReasonCode)
  reasonCode?: FeedbackReasonCode | null;

  @ApiPropertyOptional({
    nullable: true,
    maxLength: FEEDBACK_REASON_MAX_LENGTH,
    description: 'Free text, only kept with rating=down.',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @MaxLength(FEEDBACK_REASON_MAX_LENGTH)
  reason?: string | null;
}

// What the chat shows for the current user's own rating of an answer.
export class MyFeedbackDto {
  rating: FeedbackRating;
  reasonCode: FeedbackReasonCode | null;
  reason: string | null;
}
