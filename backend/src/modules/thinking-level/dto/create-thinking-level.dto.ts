import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { t } from 'src/i18n/messages';
import { GeminiThinkingLevel } from '../enums/gemini-thinking-level.enum';
import { ResponseStyle } from '../enums/response-style.enum';

// No UI endpoint calls this DTO anymore — the admin page has removed the
// ability to create new ones (a fixed set of levels, only edit/hide via
// UpdateThinkingLevelDto). The POST /admin/thinking-levels endpoint is
// kept at the API layer for a dev to call directly when a new level is
// needed (e.g. via script/Postman), not exposed in the UI.
export class CreateThinkingLevelDto {
  @ApiProperty({
    description: 'Định danh nội bộ, duy nhất, không đổi được sau khi tạo',
  })
  @IsNotEmpty({ message: () => t('thinkingLevel.keyRequired') })
  @Matches(/^[a-z0-9_]+$/, { message: () => t('thinkingLevel.keyFormat') })
  @MaxLength(50)
  key: string;

  @ApiProperty({ description: 'Tên hiển thị (tiếng Việt)' })
  @IsNotEmpty({ message: () => t('thinkingLevel.labelViRequired') })
  @IsString()
  @MaxLength(50)
  labelVi: string;

  @ApiProperty({ description: 'Tên hiển thị (tiếng Anh)' })
  @IsNotEmpty({ message: () => t('thinkingLevel.labelEnRequired') })
  @IsString()
  @MaxLength(50)
  labelEn: string;

  @ApiProperty({
    description:
      'Trần TỔNG token AN TOÀN cho 1 lượt trả lời (thinking_config luôn AUTOMATIC) — sàn tối thiểu an toàn đã benchmark: 4096.',
    minimum: 1,
    maximum: 65536,
  })
  @IsInt()
  @Min(1, { message: () => t('thinkingLevel.minOutputTokenAtLeastOne') })
  @Max(65536, { message: () => t('thinkingLevel.maxOutputTokenTooHigh') })
  maxOutputTokens: number;

  @ApiProperty({
    description:
      'Số từ mục tiêu cho câu trả lời — dùng để build câu hướng dẫn độ dài, độc lập với maxOutputTokens.',
    minimum: 10,
    maximum: 5000,
  })
  @IsInt()
  @Min(10, { message: () => t('thinkingLevel.targetWordsTooLow') })
  @Max(5000, { message: () => t('thinkingLevel.targetWordsTooHigh') })
  targetWords: number;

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
