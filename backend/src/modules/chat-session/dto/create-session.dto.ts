import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class CreateSessionDto {
  @ApiProperty({ description: 'Tên phiên chat', required: false })
  @IsOptional()
  @IsString()
  title?: string;
}
