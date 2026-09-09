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
      'Trần TỔNG token cho 1 lượt trả lời. Nếu không kèm thinkingBudget, server tự tính thinkingBudget = nửa giá trị này (xem ThinkingLevelService.update).',
    required: false,
    minimum: 1,
    maximum: 65536,
  })
  @IsOptional()
  @IsInt()
  @Min(1, { message: () => t('thinkingLevel.minOutputTokenAtLeastOne') })
  @Max(65536, { message: () => t('thinkingLevel.maxOutputTokenTooHigh') })
  maxOutputTokens?: number;

  @ApiProperty({
    description:
      'Trần token cho bước "suy nghĩ" — TUỲ CHỌN, chỉ dành cho dev tự gọi API khi cần override (UI admin không gửi field này, luôn để server tự tính = nửa maxOutputTokens). Nếu gửi, phải nhỏ hơn hẳn maxOutputTokens — server từ chối nếu vượt quá 75%.',
    required: false,
    minimum: 0,
    maximum: 32768,
  })
  @IsOptional()
  @IsInt()
  @Min(0, { message: () => t('thinkingLevel.minTokenNonNegative') })
  @Max(32768, { message: () => t('thinkingLevel.maxTokenTooHigh') })
  thinkingBudget?: number;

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
