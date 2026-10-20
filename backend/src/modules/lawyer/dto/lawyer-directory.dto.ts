import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { PageOptionsDto } from 'src/common/pagination';

export class QueryLawyerDirectoryDto extends PageOptionsDto {
  @ApiPropertyOptional({
    description: 'Practice area slug, e.g. "dat-dai"',
  })
  @IsOptional()
  @IsString()
  practiceArea?: string;
}
