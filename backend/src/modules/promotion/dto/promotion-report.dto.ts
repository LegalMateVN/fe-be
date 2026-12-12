import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate } from 'class-validator';

// The range a promotion report covers, as the page works it out from the
// Vietnam days picked: from the start of the first, to the start of the
// day after the last.
export class PromotionReportQueryDto {
  @ApiProperty({ description: 'Inclusive, ISO 8601.' })
  @Type(() => Date)
  @IsDate()
  from: Date;

  @ApiProperty({ description: 'Exclusive, ISO 8601.' })
  @Type(() => Date)
  @IsDate()
  to: Date;
}
