import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class QuestionStatsQueryDto {
  @ApiPropertyOptional({
    description:
      'How many days back to read. Left out, the whole history is read.',
    minimum: 1,
    maximum: 365,
    example: 30,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  days?: number;
}

export class UnansweredQuestionsQueryDto extends QuestionStatsQueryDto {
  @ApiPropertyOptional({
    description: 'How many questions to list, newest first.',
    minimum: 1,
    maximum: 100,
    example: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
