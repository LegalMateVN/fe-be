import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { t } from 'src/i18n/messages';
import { DeletionReason } from '../enums/deletion-reason.enum';

// A self-deletion re-asks for the password, so a stolen session alone can't
// delete the account; an account without a password (made through Google)
// sends the code mailed by POST /users/me/deletion-code instead. Which one
// is checked depends on the account, not on what is sent. A reason must be
// picked; "other" asks for the user's own words.
export class DeleteAccountDto {
  @ApiPropertyOptional({
    example: 'P@ssw0rd!',
    description: 'Required when the account has a password',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: () => t('validation.passwordRequired') })
  password?: string;

  @ApiPropertyOptional({
    example: '123456',
    description:
      'Required when the account has no password: the code from POST /users/me/deletion-code',
  })
  @IsOptional()
  @Matches(/^\d{6}$/, { message: () => t('user.deletionCodeRequired') })
  code?: string;

  @ApiProperty({ enum: DeletionReason })
  @IsEnum(DeletionReason, {
    message: () => t('validation.deletionReasonRequired'),
  })
  reason: DeletionReason;

  // Only read with reason "other" — ignored for every other reason.
  @ApiPropertyOptional({
    maxLength: 500,
    example: 'Tôi chuyển sang ứng dụng khác',
  })
  @ValidateIf((dto: DeleteAccountDto) => dto.reason === DeletionReason.OTHER)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: () => t('validation.deletionNoteRequired') })
  @MaxLength(500, { message: () => t('validation.deletionNoteMaxLength') })
  note?: string;
}
