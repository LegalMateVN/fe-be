import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

// Trims text and turns an empty string into null, so clearing a field from
// the form stores null instead of ''.
export const TrimToNull = () =>
  Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  });

// Every field optional: undefined = leave unchanged, null = clear it.
// Which fields may change depends on the verification status — see
// lawyer-verification.rules.ts.
export class UpdateLawyerProfileDto {
  @ApiPropertyOptional({ maxLength: 3000 })
  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(3000)
  bio?: string | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 70 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(70)
  yearsOfExperience?: number | null;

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

  @ApiPropertyOptional({ example: 'Công ty Luật ABC' })
  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(150)
  lawFirm?: string | null;

  @ApiPropertyOptional({ example: 'TP. Hồ Chí Minh' })
  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(100)
  province?: string | null;

  @ApiPropertyOptional({ type: [Number], example: [1, 4] })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(10)
  @IsInt({ each: true })
  practiceAreaIds?: number[];
}
