import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
} from 'class-validator';
import { UpdateLawyerProfileDto } from './lawyer-profile.dto';

// Edits a draft profile update request: the same fields as editing the
// profile directly (UpdateLawyerProfileDto), plus the documents and
// entries it replaces. undefined = leave unchanged.
export class UpdateCredentialUpdateDto extends UpdateLawyerProfileDto {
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
