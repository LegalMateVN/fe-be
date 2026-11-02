import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MAX_SERVICE_DURATION_MINUTES } from '../lawyer-schedule.rules';
import { TrimToNull } from './lawyer-profile.dto';

// The duration step and price range depend on PlatformSettings, so they're
// checked by findServiceViolation, not here.
export class CreateLawyerServiceDto {
  @ApiProperty({
    example: 1,
    description: "One of the lawyer's practice areas",
  })
  @Type(() => Number)
  @IsInt()
  practiceAreaId: number;

  @ApiProperty({ example: 'Tư vấn tranh chấp đất đai' })
  @TrimToNull()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  // Chat needs no flag: every consultation has its room (§3.2). This only
  // says whether the client may also hold it as a call.
  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  allowsCall?: boolean;

  @ApiProperty({ example: 60, description: 'A multiple of slotStepMinutes' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_SERVICE_DURATION_MINUTES)
  durationMinutes: number;

  @ApiProperty({ example: 300000, description: 'VND' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  price: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  allowScheduled?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  allowInstant?: boolean;
}

export class UpdateLawyerServiceDto extends PartialType(
  CreateLawyerServiceDto,
) {
  @ApiPropertyOptional({ description: 'false = no longer bookable' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
