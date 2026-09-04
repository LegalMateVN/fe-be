import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateThinkingLevelDto {
  @ApiProperty({ description: 'Tên hiển thị (tiếng Việt)', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  labelVi?: string;

  @ApiProperty({ description: 'Tên hiển thị (tiếng Anh)', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  labelEn?: string;

  @ApiProperty({
    description: 'Trần token cho bước "suy nghĩ" (thinking_budget)',
    required: false,
    minimum: 0,
    maximum: 32768,
  })
  @IsOptional()
  @IsInt()
  @Min(0, { message: 'Max token phải >= 0' })
  @Max(32768, { message: 'Max token vượt quá giới hạn model hỗ trợ' })
  thinkingBudget?: number;

  @ApiProperty({
    description: 'Trần token cho câu trả lời hiển thị (max_output_tokens)',
    required: false,
    minimum: 1,
    maximum: 65536,
  })
  @IsOptional()
  @IsInt()
  @Min(1, { message: 'Max output token phải >= 1' })
  @Max(65536, { message: 'Max output token vượt quá giới hạn model hỗ trợ' })
  maxOutputTokens?: number;

  @ApiProperty({ description: 'Thứ tự hiển thị', required: false })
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

  @ApiProperty({
    description: 'Ẩn/hiện khỏi bộ chọn của người dùng',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
