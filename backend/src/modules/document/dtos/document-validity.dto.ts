import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { DocumentValidityStatus } from '../enums/documentValidityStatus.enum';

// An empty form field (multipart sends every field as a string, and the
// admin form sends "" for a cleared input) means "no value".
const emptyToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? null : value;
const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

// Validity of a legal document (see Document.validityStatus). Shared by
// upload (multipart) and edit (JSON). Every field is optional; on edit a
// missing field is left as is and null clears it.
export class DocumentValidityDto {
  @ApiPropertyOptional({
    description: 'Số hiệu văn bản',
    example: '45/2013/QH13',
    maxLength: 100,
    nullable: true,
  })
  @Transform(trimmed)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  documentNumber?: string | null;

  @ApiPropertyOptional({
    description: 'Ngày ban hành (YYYY-MM-DD)',
    example: '2013-11-29',
    nullable: true,
  })
  @Transform(emptyToNull)
  @IsOptional()
  @IsDateString({ strict: true })
  issuedDate?: string | null;

  @ApiPropertyOptional({
    description: 'Ngày có hiệu lực (YYYY-MM-DD)',
    example: '2014-07-01',
    nullable: true,
  })
  @Transform(emptyToNull)
  @IsOptional()
  @IsDateString({ strict: true })
  effectiveDate?: string | null;

  @ApiPropertyOptional({
    description: 'Ngày hết hiệu lực (YYYY-MM-DD)',
    example: '2024-08-01',
    nullable: true,
  })
  @Transform(emptyToNull)
  @IsOptional()
  @IsDateString({ strict: true })
  expiredDate?: string | null;

  @ApiPropertyOptional({
    enum: DocumentValidityStatus,
    description: 'Tình trạng hiệu lực (mặc định: còn hiệu lực)',
  })
  @Transform(emptyToNull)
  @IsOptional()
  @IsEnum(DocumentValidityStatus)
  validityStatus?: DocumentValidityStatus | null;

  @ApiPropertyOptional({
    description: 'Văn bản thay thế',
    example: 'Luật Đất đai 2024 (31/2024/QH15)',
    maxLength: 255,
    nullable: true,
  })
  @Transform(trimmed)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  replacedBy?: string | null;
}

export const DOCUMENT_VALIDITY_FIELDS = [
  'documentNumber',
  'issuedDate',
  'effectiveDate',
  'expiredDate',
  'validityStatus',
  'replacedBy',
] as const;
