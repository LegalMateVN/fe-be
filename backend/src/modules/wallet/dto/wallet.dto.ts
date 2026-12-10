import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  NotEquals,
} from 'class-validator';
import { t } from 'src/i18n/messages';

// One adjustment can't move more than this (VND) — a typo guard, not a
// business rule.
export const MAX_ADJUSTMENT_AMOUNT = 100_000_000;

export class CreateWalletAdjustmentDto {
  @ApiProperty({
    description: 'VND. Positive credits the wallet, negative debits it.',
    example: 500000,
  })
  @Type(() => Number)
  @IsInt({ message: () => t('wallet.invalidAmount') })
  @NotEquals(0, { message: () => t('wallet.invalidAmount') })
  @Min(-MAX_ADJUSTMENT_AMOUNT, {
    message: () => t('wallet.adjustmentTooLarge'),
  })
  @Max(MAX_ADJUSTMENT_AMOUNT, { message: () => t('wallet.adjustmentTooLarge') })
  amount: number;

  // Shown to the user in their wallet history.
  @ApiProperty({ example: 'Nạp tiền thử nghiệm cho buổi demo' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: () => t('wallet.adjustmentNoteRequired') })
  @MaxLength(500)
  note: string;
}

export class WalletOwnerQueryDto {
  @ApiPropertyOptional({
    description: 'Part of the name or email; empty lists the newest accounts.',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
