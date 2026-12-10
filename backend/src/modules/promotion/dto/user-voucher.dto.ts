import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsDate,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { PageOptionsDto } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import {
  UserVoucherStatus,
  VoucherAudience,
} from '../enums/user-voucher.enums';
import { VOUCHER_GRANT_MAX_EMAILS } from '../user-voucher.rules';

// ── The client ───────────────────────────────────────────────────────────

export class MyVoucherQueryDto extends PageOptionsDto {
  @ApiPropertyOptional({
    enum: UserVoucherStatus,
    description: 'The tab: usable, used or expired. Default: usable.',
  })
  @IsOptional()
  @IsEnum(UserVoucherStatus)
  status?: UserVoucherStatus;
}

export class ClaimVoucherDto {
  @ApiProperty({ example: 'LEGAL50K' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: () => t('voucher.codeRequired') })
  @IsNotEmpty({ message: () => t('voucher.codeRequired') })
  @MaxLength(32, { message: () => t('voucher.codeNotFound') })
  code: string;
}

// ── The admin ────────────────────────────────────────────────────────────

export class GrantVouchersDto {
  @ApiProperty({ enum: VoucherAudience })
  @IsEnum(VoucherAudience, { message: () => t('voucher.audienceInvalid') })
  audience: VoucherAudience;

  @ApiPropertyOptional({
    description: 'For registered_since: accounts made on or after it.',
  })
  @ValidateIf((dto: GrantVouchersDto) => {
    return dto.audience === VoucherAudience.REGISTERED_SINCE;
  })
  @Type(() => Date)
  @IsDate({ message: () => t('voucher.registeredSinceRequired') })
  registeredSince?: Date;

  @ApiPropertyOptional({
    type: [String],
    description: `For emails: client addresses, at most ${VOUCHER_GRANT_MAX_EMAILS}.`,
  })
  @ValidateIf(
    (dto: GrantVouchersDto) => dto.audience === VoucherAudience.EMAILS,
  )
  @IsArray({ message: () => t('voucher.emailsRequired') })
  @ArrayNotEmpty({ message: () => t('voucher.emailsRequired') })
  @ArrayMaxSize(VOUCHER_GRANT_MAX_EMAILS, {
    message: () =>
      t('voucher.emailsTooMany', { max: VOUCHER_GRANT_MAX_EMAILS }),
  })
  @IsEmail({}, { each: true, message: () => t('voucher.emailInvalid') })
  emails?: string[];
}

export class CampaignVoucherQueryDto extends PageOptionsDto {
  @ApiPropertyOptional({ enum: UserVoucherStatus })
  @IsOptional()
  @IsEnum(UserVoucherStatus)
  status?: UserVoucherStatus;
}
