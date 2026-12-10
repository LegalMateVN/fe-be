import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PageOptionsDto } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import {
  VoucherAppliesTo,
  VoucherCampaignStatus,
  VoucherDiscountType,
} from '../enums/promotion.enums';
import { PROMOTION_MAX_AMOUNT, PROMOTION_MIN_AMOUNT } from '../voucher.rules';

const trim = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value,
);

// ── The fund ─────────────────────────────────────────────────────────────

export class PromotionAmountDto {
  @ApiProperty({ description: 'VND.', example: 5_000_000 })
  @Type(() => Number)
  @IsInt({ message: () => t('promotion.amountInvalid') })
  @Min(PROMOTION_MIN_AMOUNT, { message: () => t('promotion.amountInvalid') })
  @Max(PROMOTION_MAX_AMOUNT, { message: () => t('promotion.amountInvalid') })
  amount: number;

  @ApiPropertyOptional({ description: 'Shown in the fund history.' })
  @IsOptional()
  @trim
  @IsString()
  @MaxLength(500)
  note?: string;
}

// Money already transferred to the company account, recorded by hand.
export class ManualFundingDto extends PromotionAmountDto {
  @ApiProperty({
    description: "The bank's transaction reference for the transfer.",
    example: 'FT26121000123456',
  })
  @trim
  @IsString()
  @IsNotEmpty({ message: () => t('promotion.bankReferenceRequired') })
  @MaxLength(255)
  bankReference: string;
}

// ── Campaigns ────────────────────────────────────────────────────────────

export class VoucherCampaignDto {
  @ApiProperty({ example: 'Tư vấn đầu tiên giảm 50.000đ' })
  @trim
  @IsString()
  @IsNotEmpty({ message: () => t('voucher.nameRequired') })
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @trim
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description:
      'Typed in by clients; capitals and digits, 4–20. Leave out for a campaign only handed out.',
    example: 'LEGAL50K',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  code?: string;

  @ApiProperty({ enum: VoucherDiscountType })
  @IsEnum(VoucherDiscountType)
  discountType: VoucherDiscountType;

  @ApiProperty({ description: 'Percent (1–50) or VND.', example: 50_000 })
  @Type(() => Number)
  @IsInt({ message: () => t('voucher.discountInvalid') })
  @Min(1, { message: () => t('voucher.discountInvalid') })
  discountValue: number;

  @ApiPropertyOptional({
    description: 'Percent only: the most taken off, VND.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxDiscount?: number | null;

  @ApiPropertyOptional({ description: 'VND.', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minPrice?: number;

  @ApiPropertyOptional({
    description:
      "Discount never above the session's platform fee. Default true; turning it off is flagged to the accountant.",
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  capAtPlatformFee?: boolean;

  @ApiPropertyOptional({
    enum: VoucherAppliesTo,
    default: VoucherAppliesTo.ALL,
  })
  @IsOptional()
  @IsEnum(VoucherAppliesTo)
  appliesTo?: VoucherAppliesTo;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  firstBookingOnly?: boolean;

  @ApiProperty({ description: 'How many vouchers may be used.', example: 40 })
  @Type(() => Number)
  @IsInt()
  @Min(1, { message: () => t('voucher.quotaInvalid') })
  @Max(1_000_000)
  quota: number;

  @ApiProperty({ description: 'VND the fund may spend.', example: 2_000_000 })
  @Type(() => Number)
  @IsInt()
  @Min(1, { message: () => t('voucher.budgetInvalid') })
  @Max(PROMOTION_MAX_AMOUNT)
  budget: number;

  @ApiProperty()
  @Type(() => Date)
  @IsDate()
  startsAt: Date;

  @ApiProperty()
  @Type(() => Date)
  @IsDate()
  endsAt: Date;
}

export class RejectCampaignDto {
  @ApiProperty({ description: 'Why; the admin reads it.' })
  @trim
  @IsString()
  @IsNotEmpty({ message: () => t('voucher.rejectReasonRequired') })
  @MaxLength(1000)
  reason: string;
}

export class VoucherCampaignQueryDto extends PageOptionsDto {
  @ApiPropertyOptional({ enum: VoucherCampaignStatus })
  @IsOptional()
  @IsEnum(VoucherCampaignStatus)
  status?: VoucherCampaignStatus;
}
