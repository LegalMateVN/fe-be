import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class QueryDocumentDto {
  @ApiPropertyOptional({
    description: 'Search documents by title',
    example: 'dan su',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
