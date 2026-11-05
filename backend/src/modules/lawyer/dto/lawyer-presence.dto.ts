import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetAvailableNowDto {
  @ApiProperty()
  @IsBoolean()
  availableNow: boolean;
}
