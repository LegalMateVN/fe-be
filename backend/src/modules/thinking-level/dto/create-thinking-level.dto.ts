import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateThinkingLevelDto {
  @ApiProperty({
    description: 'Slug nội bộ, duy nhất (chỉ chữ thường/số/gạch dưới)',
    example: 'ultra',
  })
  @IsString()
  @IsNotEmpty({ message: 'Key là bắt buộc' })
  @MaxLength(50)
  @Matches(/^[a-z0-9_]+$/, {
    message: 'Key chỉ được chứa chữ thường, số và dấu gạch dưới',
  })
  key: string;

  @ApiProperty({ description: 'Tên hiển thị (tiếng Việt)', example: 'Siêu cao' })
  @IsString()
  @IsNotEmpty({ message: 'Tên hiển thị (VI) là bắt buộc' })
  @MaxLength(50)
  labelVi: string;

  @ApiProperty({ description: 'Tên hiển thị (tiếng Anh)', example: 'Ultra' })
  @IsString()
  @IsNotEmpty({ message: 'Tên hiển thị (EN) là bắt buộc' })
  @MaxLength(50)
  labelEn: string;

  @ApiProperty({
    description:
      'Trần token dành cho bước "suy nghĩ" nội bộ của Gemini (thinking_config.thinking_budget) — 0 = tắt hẳn',
    example: 16384,
    minimum: 0,
    maximum: 32768,
  })
  @IsInt()
  @Min(0, { message: 'Max token phải >= 0' })
  @Max(32768, { message: 'Max token vượt quá giới hạn model hỗ trợ' })
  thinkingBudget: number;

  @ApiProperty({
    description:
      'Trần token cho CÂU TRẢ LỜI hiển thị (max_output_tokens) — cộng với thinkingBudget = tổng token AI được tự sinh ra cho 1 lượt',
    example: 4096,
    minimum: 1,
    maximum: 65536,
  })
  @IsInt()
  @Min(1, { message: 'Max output token phải >= 1' })
  @Max(65536, { message: 'Max output token vượt quá giới hạn model hỗ trợ' })
  maxOutputTokens: number;

  @ApiProperty({ description: 'Thứ tự hiển thị trong bộ chọn', required: false })
  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @ApiProperty({
    description: 'Đặt làm mức mặc định (tự bỏ mặc định của mức khác)',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
