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
import { t } from 'src/i18n/messages';

// Không còn endpoint UI nào gọi tới DTO này — trang admin đã bỏ khả năng tạo
// mới (số mức cố định, chỉ sửa/ẩn qua UpdateThinkingLevelDto). Giữ lại
// endpoint POST /admin/thinking-levels ở tầng API cho dev tự gọi trực tiếp
// khi cần thêm mức mới (vd qua script/Postman), không lộ ra UI.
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
      'Trần TỔNG token cho 1 lượt trả lời. Nếu không kèm thinkingBudget, server tự tính thinkingBudget = nửa giá trị này (xem ThinkingLevelService.create/update).',
    minimum: 1,
    maximum: 65536,
  })
  @IsInt()
  @Min(1, { message: () => t('thinkingLevel.minOutputTokenAtLeastOne') })
  @Max(65536, { message: () => t('thinkingLevel.maxOutputTokenTooHigh') })
  maxOutputTokens: number;

  @ApiProperty({
    description:
      'Trần token cho bước "suy nghĩ" — TUỲ CHỌN, chỉ dành cho dev tự gọi API khi cần override (UI admin không gửi field này, luôn để server tự tính = nửa maxOutputTokens). Nếu gửi, phải nhỏ hơn hẳn maxOutputTokens — server từ chối nếu vượt quá 75% (xem MAX_THINKING_BUDGET_RATIO).',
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
    description:
      'Hướng dẫn phong cách trả lời tự viết tay — LUÔN được ghép THÊM vào hướng dẫn độ dài tự động, không thay thế.',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  promptGuidance?: string;
}
