import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class QueryLegalTopicDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 8, default: 4 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(8)
  @IsOptional()
  limit: number = 4;
}
