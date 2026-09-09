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
import { t } from 'src/i18n/messages';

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
    description:
      'Trần token cho bước "suy nghĩ" (thinking_budget) — CHIA CHUNG 1 quỹ token với maxOutputTokens, phải nhỏ hơn hẳn maxOutputTokens (xem mô tả field đó).',
    required: false,
    minimum: 0,
    maximum: 32768,
  })
  @IsOptional()
  @IsInt()
  @Min(0, { message: () => t('thinkingLevel.minTokenNonNegative') })
  @Max(32768, { message: () => t('thinkingLevel.maxTokenTooHigh') })
  thinkingBudget?: number;

  @ApiProperty({
    description:
      'Trần TỔNG token cho 1 lượt (thinking + câu trả lời hiển thị cùng chia sẻ quỹ này, đã kiểm chứng bằng test API thật — không phải 2 quỹ cộng dồn riêng). Server từ chối nếu thinkingBudget > 75% giá trị này.',
    required: false,
    minimum: 1,
    maximum: 65536,
  })
  @IsOptional()
  @IsInt()
  @Min(1, { message: () => t('thinkingLevel.minOutputTokenAtLeastOne') })
  @Max(65536, { message: () => t('thinkingLevel.maxOutputTokenTooHigh') })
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

  @ApiProperty({
    description:
      'Hướng dẫn phong cách trả lời tự viết tay — LUÔN được ghép THÊM vào hướng dẫn độ dài tự động (quy đổi từ maxOutputTokens - thinkingBudget), không thay thế.',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  promptGuidance?: string;
}
