import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';
import { PageOptionsDto } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import { VerificationStatus } from '../enums/lawyer.enums';

export class QueryLawyerAdminDto extends PageOptionsDto {
  @ApiPropertyOptional({ enum: VerificationStatus })
  @IsOptional()
  @IsEnum(VerificationStatus)
  verificationStatus?: VerificationStatus;

  @ApiPropertyOptional({
    description: 'Only lawyers with a credential update waiting for review',
  })
  @IsOptional()
  @Transform(
    ({ value }: { value: unknown }) => value === true || value === 'true',
  )
  @IsBoolean()
  pendingCredentialUpdate?: boolean;

  @ApiPropertyOptional({
    description: 'Name, email or license number (accent-insensitive)',
  })
  @IsOptional()
  @IsString()
  search?: string;
}

export class RejectLawyerDto {
  @ApiProperty({
    example: 'Ảnh thẻ luật sư bị mờ, vui lòng tải lại bản rõ nét.',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(10, 1000, { message: () => t('lawyer.rejectReasonLength') })
  reason: string;
}
