import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

export class DailyStatsQueryDto {
  @ApiProperty({
    description: 'Month to drill down into, formatted YYYY-MM',
    example: '2026-09',
  })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'month must be formatted YYYY-MM',
  })
  month: string;
}
