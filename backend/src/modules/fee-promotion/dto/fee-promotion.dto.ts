import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsDate,
  IsEmail,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { PageOptionsDto } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import {
  FeePromotionAudience,
  FeePromotionStatus,
} from '../enums/fee-promotion.enums';

export const FEE_PROMOTION_MAX_EMAILS = 500;
export const FEE_PROMOTION_MAX_CONSULTATIONS = 1000;
export const FEE_PROMOTION_MAX_DAYS = 366;

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

// A new fee programme (accountant-voucher.md § B8 L2). Not editable once
// made: an admin ends it and makes another, so what lawyers were told
// never changes under them.
export class CreateFeePromotionDto {
  @ApiProperty({ example: 'Tháng đất đai' })
  @Transform(trim)
  @IsString({ message: () => t('feePromotion.nameRequired') })
  @Length(3, 160, { message: () => t('feePromotion.nameRequired') })
  name: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ example: 5, description: 'Below the standard fee.' })
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: () => t('feePromotion.feeInvalid') },
  )
  @Min(0.01, { message: () => t('feePromotion.feeInvalid') })
  @Max(99.99, { message: () => t('feePromotion.feeInvalid') })
  feePercent: number;

  @ApiProperty({ description: 'A time in the past means now.' })
  @Type(() => Date)
  @IsDate({ message: () => t('feePromotion.periodInvalid') })
  startsAt: Date;

  @ApiProperty()
  @Type(() => Date)
  @IsDate({ message: () => t('feePromotion.periodInvalid') })
  endsAt: Date;

  @ApiProperty({ enum: FeePromotionAudience })
  @IsEnum(FeePromotionAudience, {
    message: () => t('feePromotion.audienceInvalid'),
  })
  audience: FeePromotionAudience;

  @ApiPropertyOptional({ type: [Number], description: 'For practice_areas.' })
  @ValidateIf(
    (dto: CreateFeePromotionDto) =>
      dto.audience === FeePromotionAudience.PRACTICE_AREAS,
  )
  @IsArray({ message: () => t('feePromotion.practiceAreasRequired') })
  @ArrayNotEmpty({ message: () => t('feePromotion.practiceAreasRequired') })
  @ArrayMaxSize(100)
  @Type(() => Number)
  @IsInt({ each: true, message: () => t('feePromotion.practiceAreaNotFound') })
  practiceAreaIds?: number[];

  @ApiPropertyOptional({
    type: [String],
    description: `For lawyers: their account emails, at most ${FEE_PROMOTION_MAX_EMAILS}.`,
  })
  @ValidateIf(
    (dto: CreateFeePromotionDto) =>
      dto.audience === FeePromotionAudience.LAWYERS,
  )
  @IsArray({ message: () => t('feePromotion.emailsRequired') })
  @ArrayNotEmpty({ message: () => t('feePromotion.emailsRequired') })
  @ArrayMaxSize(FEE_PROMOTION_MAX_EMAILS, {
    message: () =>
      t('feePromotion.emailsTooMany', { max: FEE_PROMOTION_MAX_EMAILS }),
  })
  @IsEmail({}, { each: true, message: () => t('feePromotion.emailInvalid') })
  emails?: string[];

  @ApiPropertyOptional({
    nullable: true,
    description:
      'Consultations each lawyer gets at this fee; empty = no limit.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({
    message: () =>
      t('feePromotion.maxInvalid', { max: FEE_PROMOTION_MAX_CONSULTATIONS }),
  })
  @Min(1, {
    message: () =>
      t('feePromotion.maxInvalid', { max: FEE_PROMOTION_MAX_CONSULTATIONS }),
  })
  @Max(FEE_PROMOTION_MAX_CONSULTATIONS, {
    message: () =>
      t('feePromotion.maxInvalid', { max: FEE_PROMOTION_MAX_CONSULTATIONS }),
  })
  maxConsultationsPerLawyer?: number | null;
}

export class FeePromotionQueryDto extends PageOptionsDto {
  @ApiPropertyOptional({ enum: FeePromotionStatus })
  @IsOptional()
  @IsEnum(FeePromotionStatus)
  status?: FeePromotionStatus;
}
