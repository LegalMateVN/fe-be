import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class CreateSessionDto {
  @ApiProperty({ description: 'Chat session title', required: false })
  @IsOptional()
  @IsString()
  title?: string;
}
