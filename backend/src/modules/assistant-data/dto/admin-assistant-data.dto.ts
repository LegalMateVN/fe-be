import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  DateRangeQueryDto,
  EARNINGS_PERIODS,
  MAX_LIST,
} from './assistant-data.dto';
import type { EarningsPeriod } from '../../earnings/earnings.mapper';

// The admin's questions about the whole platform (staff-ai-assistant.md
// §11). Date ranges work as for the lawyer (assistant-data.dto.ts).

export class FinanceQueryDto extends DateRangeQueryDto {
  @ApiPropertyOptional({ enum: EARNINGS_PERIODS, default: 'month' })
  @IsOptional()
  @IsIn(EARNINGS_PERIODS)
  groupBy: EarningsPeriod = 'month';
}

// earnings: what reached their wallets (ledger, net of dispute refunds);
// consultations: consultations completed; rating: current average of
// visible reviews (the range does not apply to it).
export const TOP_LAWYER_METRICS = [
  'earnings',
  'consultations',
  'rating',
] as const;
export type TopLawyerMetric = (typeof TOP_LAWYER_METRICS)[number];

export class TopLawyersQueryDto extends DateRangeQueryDto {
  @ApiPropertyOptional({ enum: TOP_LAWYER_METRICS, default: 'earnings' })
  @IsOptional()
  @IsIn(TOP_LAWYER_METRICS)
  metric: TopLawyerMetric = 'earnings';

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_LIST, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_LIST)
  limit: number = 10;
}

// The AI-question figures come from the question-stats screen, which
// counts back from now in days; the other figures of these routes use the
// same window so they line up.
export const MAX_STATS_DAYS = 366;

export class DaysQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: MAX_STATS_DAYS, default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_STATS_DAYS)
  days: number = 30;
}

export class UserLookupQueryDto {
  @ApiProperty({
    example: 'client01@demo.legalmate.vn',
    description: 'An email (exact) or part of a name',
  })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  query: string;
}
