import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateSessionDto {
  @ApiProperty({ description: 'Trạng thái ghim của phiên chat' })
  @IsBoolean()
  isPinned: boolean;
}
