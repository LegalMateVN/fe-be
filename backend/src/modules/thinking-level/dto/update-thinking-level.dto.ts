import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { t } from 'src/i18n/messages';
import { GeminiThinkingLevel } from '../enums/gemini-thinking-level.enum';
import { ResponseStyle } from '../enums/response-style.enum';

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
      'Trần TỔNG token AN TOÀN cho 1 lượt trả lời (thinking_config luôn AUTOMATIC, không ép trần riêng cho thinking nữa) — sàn tối thiểu an toàn đã benchmark: 4096.',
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
      'Số từ mục tiêu cho câu trả lời — dùng để build câu hướng dẫn độ dài, độc lập với maxOutputTokens.',
    required: false,
    minimum: 10,
    maximum: 5000,
  })
  @IsOptional()
  @IsInt()
  @Min(10, { message: () => t('thinkingLevel.targetWordsTooLow') })
  @Max(5000, { message: () => t('thinkingLevel.targetWordsTooHigh') })
  targetWords?: number;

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
      'Phong cách trả lời — ENUM cố định, LUÔN được ghép THÊM vào hướng dẫn độ dài tự động, không thay thế.',
    required: false,
    enum: ResponseStyle,
  })
  @IsOptional()
  @IsEnum(ResponseStyle, {
    message: () => t('thinkingLevel.styleKeyInvalid'),
  })
  styleKey?: ResponseStyle;

  @ApiProperty({
    description:
      'Mức suy nghĩ của Gemini (thinking_level). Null = tự động, model tự quyết.',
    required: false,
    nullable: true,
    enum: GeminiThinkingLevel,
  })
  @IsOptional()
  @IsEnum(GeminiThinkingLevel, {
    message: () => t('thinkingLevel.geminiThinkingLevelInvalid'),
  })
  geminiThinkingLevel?: GeminiThinkingLevel | null;
}
