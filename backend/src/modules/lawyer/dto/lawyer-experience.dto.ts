import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ExperienceType } from '../enums/lawyer.enums';
import { TrimToNull } from './lawyer-profile.dto';

export class CreateLawyerExperienceDto {
  @ApiProperty({ enum: ExperienceType })
  @IsEnum(ExperienceType)
  type: ExperienceType;

  @ApiProperty({ example: 'Cử nhân Luật' })
  @TrimToNull()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title: string;

  @ApiProperty({ example: 'Đại học Luật TP. Hồ Chí Minh' })
  @TrimToNull()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  organization: string;

  @ApiPropertyOptional({
    example: 'Tầng 5, 123 Nguyễn Huệ, P. Bến Nghé, Q.1, TP. Hồ Chí Minh',
    description:
      'Workplace address — required for a current workplace (work entry without toDate), ignored for education',
  })
  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(255)
  address?: string | null;

  @ApiPropertyOptional({ example: '2012-09-01' })
  @IsOptional()
  @IsDateString({ strict: true })
  fromDate?: string | null;

  @ApiPropertyOptional({
    example: '2016-06-30',
    description: 'Omit or null if ongoing',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  toDate?: string | null;
}

export class UpdateLawyerExperienceDto extends PartialType(
  CreateLawyerExperienceDto,
) {}
