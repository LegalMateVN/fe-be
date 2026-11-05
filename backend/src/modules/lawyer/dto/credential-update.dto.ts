import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { TrimToNull } from './lawyer-profile.dto';

// Edits a draft credential update request. undefined = leave unchanged.
export class UpdateCredentialUpdateDto {
  @ApiPropertyOptional({ example: '12345/TP/LS-CCHN' })
  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(50)
  licenseNumber?: string | null;

  @ApiPropertyOptional({ example: 'Đoàn Luật sư TP. Hồ Chí Minh' })
  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(150)
  barAssociation?: string | null;

  @ApiPropertyOptional({
    type: [Number],
    description:
      'Active documents this request replaces (kept as superseded once approved)',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(10)
  @IsInt({ each: true })
  supersedeDocumentIds?: number[];

  @ApiPropertyOptional({
    type: [Number],
    description:
      'Active education/work entries this request removes (an edit = remove the old one + propose a new one); kept as superseded once approved',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(20)
  @IsInt({ each: true })
  supersedeExperienceIds?: number[];
}
