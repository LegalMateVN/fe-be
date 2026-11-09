import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { PageOptionsDto } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import { WithdrawalStatus } from '../enums/withdrawal.enums';

const trim = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value,
);

export class CreateWithdrawalDto {
  @ApiProperty({ description: 'The bank account to be paid to.', example: 1 })
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  bankAccountId: number;

  // The real bounds are minWithdrawalAmount / dailyWithdrawalLimit from
  // PlatformSettings; the service checks them against the owner's day.
  @ApiProperty({ description: 'VND.', example: 200000 })
  @Type(() => Number)
  @IsInt({ message: () => t('withdrawal.amountInvalid') })
  @IsPositive({ message: () => t('withdrawal.amountInvalid') })
  amount: number;
}

// The request again, with the code mailed for it
// (WithdrawalCodeService.confirm).
export class ConfirmWithdrawalDto extends CreateWithdrawalDto {
  @ApiProperty({
    description:
      'The 6-digit code from POST /wallets/me/withdrawals/code, sent for this same account and amount.',
    example: '048213',
  })
  @trim
  @IsString({ message: () => t('withdrawal.codeRequired') })
  @Matches(/^\d{6}$/, { message: () => t('withdrawal.codeRequired') })
  code: string;
}

export class PayWithdrawalDto {
  @ApiProperty({
    description: "The bank's transaction reference for the transfer.",
    example: 'FT26102600123456',
  })
  @trim
  @IsString()
  @IsNotEmpty({ message: () => t('withdrawal.payoutReferenceRequired') })
  @MaxLength(255)
  payoutReference: string;

  @ApiPropertyOptional({ description: 'Shown to the owner.' })
  @IsOptional()
  @trim
  @IsString()
  @MaxLength(1000)
  adminNote?: string;
}

export class RejectWithdrawalDto {
  @ApiProperty({ description: 'Why; shown to the owner.' })
  @trim
  @IsString()
  @IsNotEmpty({ message: () => t('withdrawal.adminNoteRequired') })
  @MaxLength(1000)
  adminNote: string;
}

export class WithdrawalQueryDto extends PageOptionsDto {
  @ApiPropertyOptional({ enum: WithdrawalStatus })
  @IsOptional()
  @IsEnum(WithdrawalStatus)
  status?: WithdrawalStatus;
}
