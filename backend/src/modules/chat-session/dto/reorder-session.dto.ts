import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsOptional } from 'class-validator';

export class ReorderSessionDto {
  @ApiProperty({
    description:
      'ID of the chat session that should end up immediately BEFORE (more recent than) the dragged session. Leave empty to drop it at the top of the list.',
    required: false,
  })
  @IsOptional()
  @IsInt()
  prevSessionId?: number;

  @ApiProperty({
    description:
      'ID of the chat session that should end up immediately AFTER (older than) the dragged session. Leave empty to drop it at the bottom of the list.',
    required: false,
  })
  @IsOptional()
  @IsInt()
  nextSessionId?: number;
}
