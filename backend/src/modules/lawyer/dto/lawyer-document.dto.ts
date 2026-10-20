import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { LawyerDocumentType } from '../enums/lawyer.enums';

// The multipart body's text field next to `file`.
export class UploadLawyerDocumentDto {
  @ApiProperty({ enum: LawyerDocumentType })
  @IsEnum(LawyerDocumentType)
  type: LawyerDocumentType;
}
