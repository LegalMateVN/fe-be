import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ConsultationStatus } from '../../consultation/enums/consultation.enums';
import type { EarningsPeriod } from '../../earnings/earnings.mapper';

// Shapes are checked here; whether the dates are real ones and the range is
// within limits is resolveRange's job (assistant-data.rules.ts).
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// The days a question covers, Vietnam time, both ends included.
export class DateRangeQueryDto {
  @ApiPropertyOptional({ example: '2026-11-01', description: 'YYYY-MM-DD' })
  @IsOptional()
  @Matches(DATE)
  from?: string;

  @ApiPropertyOptional({ example: '2026-11-30', description: 'YYYY-MM-DD' })
  @IsOptional()
  @Matches(DATE)
  to?: string;
}

export const MAX_LIST = 50;
const DEFAULT_LIST = 20;

export class ScheduleQueryDto extends DateRangeQueryDto {
  @ApiPropertyOptional({ enum: ConsultationStatus })
  @IsOptional()
  @IsEnum(ConsultationStatus)
  status?: ConsultationStatus;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_LIST, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_LIST)
  limit: number = DEFAULT_LIST;
}

export const EARNINGS_PERIODS: EarningsPeriod[] = ['day', 'week', 'month'];

export class EarningsQueryDto extends DateRangeQueryDto {
  @ApiPropertyOptional({ enum: EARNINGS_PERIODS, default: 'month' })
  @IsOptional()
  @IsIn(EARNINGS_PERIODS)
  groupBy: EarningsPeriod = 'month';
}

// "recent": latest consultation first; "consultations": most consultations
// first (who comes back the most).
export const CLIENT_SORTS = ['recent', 'consultations'] as const;
export type ClientSort = (typeof CLIENT_SORTS)[number];

export class ClientsQueryDto extends DateRangeQueryDto {
  @ApiPropertyOptional({ enum: CLIENT_SORTS, default: 'recent' })
  @IsOptional()
  @IsIn(CLIENT_SORTS)
  sort: ClientSort = 'recent';

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_LIST, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_LIST)
  limit: number = DEFAULT_LIST;
}

export class ClientHistoryQueryDto {
  @ApiProperty({ example: 'Nguyễn Văn An' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;
}

export const MAX_FREE_DAYS = 14;

export class FreeSlotsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: MAX_FREE_DAYS, default: 7 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_FREE_DAYS)
  days: number = 7;
}
