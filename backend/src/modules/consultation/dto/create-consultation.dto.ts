import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { ConsultationChannel } from '../enums/consultation.enums';
import { t } from 'src/i18n/messages';

// Same limit as the booking panel's textarea.
export const MAX_PROBLEM_LENGTH = 2000;

// A scheduled booking. The service decides the lawyer, duration and price;
// whether the start time is bookable depends on PlatformSettings and the
// lawyer's open hours, so it's checked in ConsultationBookingService.
export class CreateConsultationDto {
  @ApiProperty({ example: 12, description: 'An active service of the lawyer' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  serviceId: number;

  // Ignored: the service decides (phase2-data-model.md §3.1). Still
  // accepted so app builds that send it keep booking.
  @ApiPropertyOptional({
    enum: ConsultationChannel,
    deprecated: true,
    description:
      'Ignored — a service with allowsCall is always hired with calls',
  })
  @IsOptional()
  @IsEnum(ConsultationChannel)
  channel?: ConsultationChannel;

  @ApiProperty({ example: '2026-10-28T02:00:00.000Z' })
  @IsISO8601({ strict: true })
  startAt: string;

  @ApiProperty({ maxLength: MAX_PROBLEM_LENGTH })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: () => t('consultation.problemRequired') })
  @MaxLength(MAX_PROBLEM_LENGTH, {
    message: () =>
      t('consultation.problemTooLong', { max: MAX_PROBLEM_LENGTH }),
  })
  problemDescription: string;
}

// An instant consultation: no time to pick, it runs from the moment the
// lawyer accepts (phase2-data-model.md §4, "Luồng tư vấn ngay").
export class CreateInstantConsultationDto {
  @ApiProperty({ example: 12, description: 'An active service of the lawyer' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  serviceId: number;

  // Ignored: the service decides (phase2-data-model.md §3.1). Still
  // accepted so app builds that send it keep booking.
  @ApiPropertyOptional({
    enum: ConsultationChannel,
    deprecated: true,
    description:
      'Ignored — a service with allowsCall is always hired with calls',
  })
  @IsOptional()
  @IsEnum(ConsultationChannel)
  channel?: ConsultationChannel;

  @ApiProperty({ maxLength: MAX_PROBLEM_LENGTH })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: () => t('consultation.problemRequired') })
  @MaxLength(MAX_PROBLEM_LENGTH, {
    message: () =>
      t('consultation.problemTooLong', { max: MAX_PROBLEM_LENGTH }),
  })
  problemDescription: string;
}
