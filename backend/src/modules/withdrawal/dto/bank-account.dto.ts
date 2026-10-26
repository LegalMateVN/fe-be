import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { t } from 'src/i18n/messages';

// A bank account is cheap to save but each one is another line the admin
// reads when paying out; a handful is plenty.
export const MAX_BANK_ACCOUNTS = 5;

const trim = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value,
);

export class CreateBankAccountDto {
  // The code the frontend's bank list uses, e.g. 'VCB'.
  @ApiProperty({ example: 'VCB' })
  @trim
  @IsString()
  @IsNotEmpty({ message: () => t('bankAccount.bankCodeRequired') })
  @MaxLength(20)
  bankCode: string;

  @ApiProperty({ example: 'Ngân hàng TMCP Ngoại thương Việt Nam' })
  @trim
  @IsString()
  @IsNotEmpty({ message: () => t('bankAccount.bankCodeRequired') })
  @MaxLength(255)
  bankName: string;

  @ApiProperty({ example: '1012345678' })
  @trim
  @IsString()
  @Matches(/^[0-9]{6,32}$/, {
    message: () => t('bankAccount.accountNumberInvalid'),
  })
  accountNumber: string;

  // Banks print the holder's name without accents and in capitals.
  @ApiProperty({ example: 'NGUYEN DUC HUNG' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @IsNotEmpty({ message: () => t('bankAccount.accountHolderRequired') })
  @MaxLength(255)
  accountHolderName: string;

  @ApiPropertyOptional({
    description: 'Preselect this account on the withdrawal form.',
  })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateBankAccountDto extends PartialType(CreateBankAccountDto) {}
