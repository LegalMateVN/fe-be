import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PageOptionsDto } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import { ReportCategory, ReportStatus } from '../enums/report.enums';
import {
  MAX_REPORT_DESCRIPTION_LENGTH,
  MIN_REPORT_DESCRIPTION_LENGTH,
} from '../report.rules';

const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

// category dispute_refund opens a dispute of the consultation.
export class CreateReportDto {
  @ApiProperty({ enum: ReportCategory })
  @IsEnum(ReportCategory)
  category: ReportCategory;

  @ApiProperty({
    minLength: MIN_REPORT_DESCRIPTION_LENGTH,
    maxLength: MAX_REPORT_DESCRIPTION_LENGTH,
  })
  @Trim()
  @IsString()
  @MinLength(MIN_REPORT_DESCRIPTION_LENGTH, {
    message: () =>
      t('report.descriptionLength', {
        min: MIN_REPORT_DESCRIPTION_LENGTH,
        max: MAX_REPORT_DESCRIPTION_LENGTH,
      }),
  })
  @MaxLength(MAX_REPORT_DESCRIPTION_LENGTH, {
    message: () =>
      t('report.descriptionLength', {
        min: MIN_REPORT_DESCRIPTION_LENGTH,
        max: MAX_REPORT_DESCRIPTION_LENGTH,
      }),
  })
  description: string;
}

// open = not decided yet (open or reviewing); closed = resolved or dismissed.
export enum ReportStatusFilter {
  OPEN = 'open',
  CLOSED = 'closed',
}

export class QueryAdminReportsDto extends PageOptionsDto {
  @ApiPropertyOptional({
    enum: ReportStatusFilter,
    default: ReportStatusFilter.OPEN,
  })
  @IsOptional()
  @IsEnum(ReportStatusFilter)
  status?: ReportStatusFilter;

  @ApiPropertyOptional({ enum: ReportCategory })
  @IsOptional()
  @IsEnum(ReportCategory)
  category?: ReportCategory;

  @ApiPropertyOptional({
    description: "The client's or the lawyer's name or email",
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

// How an admin closes a report. A dispute is either dismissed (the lawyer
// keeps the earning) or resolved with a refund of refundAmount; any other
// report is resolved or dismissed with a note.
export class ResolveReportDto {
  @ApiProperty({ enum: [ReportStatus.RESOLVED, ReportStatus.DISMISSED] })
  @IsIn([ReportStatus.RESOLVED, ReportStatus.DISMISSED])
  outcome: ReportStatus.RESOLVED | ReportStatus.DISMISSED;

  // Shown to the client, and for a dispute to the lawyer as well.
  @ApiProperty({ maxLength: 1000 })
  @Trim()
  @IsString()
  @IsNotEmpty({ message: () => t('report.adminNoteRequired') })
  @MaxLength(1000)
  adminNote: string;

  @ApiPropertyOptional({
    description:
      "VND back to the client; a resolved dispute only, 1..paidAmount (the price less a voucher's discount)",
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: () => t('report.refundAmountInvalid') })
  @Min(1, { message: () => t('report.refundAmountInvalid') })
  refundAmount?: number;
}
