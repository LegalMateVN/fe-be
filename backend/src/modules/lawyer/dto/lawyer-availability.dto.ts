import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsISO8601,
  ValidateNested,
} from 'class-validator';
import { MAX_WINDOWS_PER_REQUEST } from '../lawyer-schedule.rules';

export class AvailabilityWindowDto {
  @ApiProperty({ example: '2026-10-21T01:00:00.000Z' })
  @IsISO8601({ strict: true })
  startAt: string;

  @ApiProperty({ example: '2026-10-21T04:30:00.000Z' })
  @IsISO8601({ strict: true })
  endAt: string;
}

// Several windows at once, e.g. the same hours on every picked day. Saved
// all or nothing.
export class CreateAvailabilitiesDto {
  @ApiProperty({ type: [AvailabilityWindowDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_WINDOWS_PER_REQUEST)
  @ValidateNested({ each: true })
  @Type(() => AvailabilityWindowDto)
  windows: AvailabilityWindowDto[];
}
