import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { t } from 'src/i18n/messages';
import { DeletionReason } from '../enums/deletion-reason.enum';

// A self-deletion re-asks for the password, so a stolen session alone can't
// delete the account. A reason must be picked; "other" asks for the user's
// own words.
export class DeleteAccountDto {
  @ApiProperty({ example: 'P@ssw0rd!' })
  @IsString()
  @IsNotEmpty({ message: () => t('validation.passwordRequired') })
  password: string;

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
