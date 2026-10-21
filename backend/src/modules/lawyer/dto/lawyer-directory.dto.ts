import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PageOptionsDto } from 'src/common/pagination';

export enum LawyerDirectorySort {
  // Best rated first — the home page's order.
  RATING = 'rating',
  REVIEWS = 'reviews',
  EXPERIENCE = 'experience',
  // By the cheapest active service; lawyers without one go last.
  PRICE_ASC = 'price_asc',
  PRICE_DESC = 'price_desc',
}

export class QueryLawyerDirectoryDto extends PageOptionsDto {
  @ApiPropertyOptional({
    description: 'Practice area slug, e.g. "dat-dai"',
  })
  @IsOptional()
  @IsString()
  practiceArea?: string;

  @ApiPropertyOptional({ description: "Part of the lawyer's name" })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({
    example: 'TP. Hồ Chí Minh',
    description: 'Exact province, as listed by GET /lawyers/provinces',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  province?: string;

  @ApiPropertyOptional({
    description: 'Has an active service costing at least this much (VND)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minPrice?: number;

  @ApiPropertyOptional({
    description: 'Has an active service costing at most this much (VND)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxPrice?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 5, example: 4 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  minRating?: number;

  @ApiPropertyOptional({
    enum: LawyerDirectorySort,
    default: LawyerDirectorySort.RATING,
  })
  @IsOptional()
  @IsEnum(LawyerDirectorySort)
  sort?: LawyerDirectorySort;
}
