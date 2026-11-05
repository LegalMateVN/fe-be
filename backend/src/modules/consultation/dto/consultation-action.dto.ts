import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { t } from 'src/i18n/messages';

export const MAX_REASON_LENGTH = 500;
export const MAX_SUMMARY_FIELD_LENGTH = 5000;

const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

// Blank means "no reason given", stored as null.
const TrimToNull = () =>
  Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  });

// A client cancelling, or a lawyer rejecting a request: the reason is
// optional and shown to the other side.
export class OptionalReasonDto {
  @ApiPropertyOptional({ maxLength: MAX_REASON_LENGTH })
  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(MAX_REASON_LENGTH, {
    message: () => t('consultation.reasonTooLong', { max: MAX_REASON_LENGTH }),
  })
  reason?: string | null;
}

// A lawyer cancelling a booking they accepted owes the client a reason.
export class RequiredReasonDto {
  @ApiProperty({ maxLength: MAX_REASON_LENGTH })
  @Trim()
  @IsString()
  @IsNotEmpty({ message: () => t('consultation.reasonRequired') })
  @MaxLength(MAX_REASON_LENGTH, {
    message: () => t('consultation.reasonTooLong', { max: MAX_REASON_LENGTH }),
  })
  reason: string;
}

// "Kết quả tư vấn": all three parts are required to complete a
// consultation (phase2-data-model.md §2.7).
export class SubmitSummaryDto {
  @ApiProperty({ description: 'What was discussed and concluded' })
  @Trim()
  @IsString()
  @IsNotEmpty({ message: () => t('consultation.summaryRequired') })
  @MaxLength(MAX_SUMMARY_FIELD_LENGTH)
  summary: string;

  @ApiProperty({ description: 'The laws and articles relied on' })
  @Trim()
  @IsString()
  @IsNotEmpty({ message: () => t('consultation.legalBasisRequired') })
  @MaxLength(MAX_SUMMARY_FIELD_LENGTH)
  legalBasis: string;

  @ApiProperty({ description: 'What the client should do next' })
  @Trim()
  @IsString()
  @IsNotEmpty({ message: () => t('consultation.recommendationsRequired') })
  @MaxLength(MAX_SUMMARY_FIELD_LENGTH)
  recommendations: string;
}
