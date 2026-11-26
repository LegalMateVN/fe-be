import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PageOptionsDto } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import { MAX_REVIEW_COMMENT_LENGTH } from '../review.rules';

export class CreateReviewDto {
  @ApiProperty({ minimum: 1, maximum: 5, example: 5 })
  @Type(() => Number)
  @IsInt({ message: () => t('review.ratingRange') })
  @Min(1, { message: () => t('review.ratingRange') })
  @Max(5, { message: () => t('review.ratingRange') })
  rating: number;

  // Blank means no comment, stored as null.
  @ApiPropertyOptional({ maxLength: MAX_REVIEW_COMMENT_LENGTH })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  })
  @IsString()
  @MaxLength(MAX_REVIEW_COMMENT_LENGTH, {
    message: () =>
      t('review.commentTooLong', { max: MAX_REVIEW_COMMENT_LENGTH }),
  })
  comment?: string | null;

  // Leaves the reviewer's name out of the public profile.
  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isAnonymous?: boolean;
}

export class UpdateReviewDto extends PartialType(CreateReviewDto) {}

export enum ReviewSort {
  NEWEST = 'newest',
  HIGHEST = 'highest',
  LOWEST = 'lowest',
}

// "true" / "false" from the query string.
const BooleanQuery = () =>
  Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  );

// What every review list can be narrowed and ordered by (the public
// profile and the admins' list).
export class QueryReviewsDto extends PageOptionsDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiPropertyOptional({ description: 'Only reviews with a comment' })
  @IsOptional()
  @BooleanQuery()
  @IsBoolean()
  withComment?: boolean;

  @ApiPropertyOptional({ enum: ReviewSort, default: ReviewSort.NEWEST })
  @IsOptional()
  @IsEnum(ReviewSort)
  sort?: ReviewSort;

  @ApiPropertyOptional({
    description: 'Words in the comment, accents and case aside',
    maxLength: 100,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(100)
  q?: string;
}

export enum ReviewVisibility {
  ALL = 'all',
  VISIBLE = 'visible',
  HIDDEN = 'hidden',
}

export enum ReviewAnonymity {
  ALL = 'all',
  ANONYMOUS = 'anonymous',
  NAMED = 'named',
}

export class QueryAdminReviewsDto extends QueryReviewsDto {
  @ApiPropertyOptional({
    enum: ReviewVisibility,
    default: ReviewVisibility.ALL,
  })
  @IsOptional()
  @IsEnum(ReviewVisibility)
  visibility?: ReviewVisibility;

  @ApiPropertyOptional({ enum: ReviewAnonymity, default: ReviewAnonymity.ALL })
  @IsOptional()
  @IsEnum(ReviewAnonymity)
  anonymity?: ReviewAnonymity;

  @ApiPropertyOptional({
    description: "The reviewer's or the lawyer's name or email",
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class SetReviewHiddenDto {
  @ApiProperty({ description: 'true hides it from the profile and the totals' })
  @IsBoolean()
  isHidden: boolean;
}
