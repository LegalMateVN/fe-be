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
      'Trần token dành cho bước "suy nghĩ" nội bộ của Gemini (thinking_config.thinking_budget) — 0 = tắt hẳn. CHIA CHUNG 1 quỹ token với maxOutputTokens (không phải cộng thêm riêng) — phải nhỏ hơn hẳn maxOutputTokens, xem mô tả field đó.',
    example: 4096,
    minimum: 0,
    maximum: 32768,
  })
  @IsInt()
  @Min(0, { message: 'Max token phải >= 0' })
  @Max(32768, { message: 'Max token vượt quá giới hạn model hỗ trợ' })
  thinkingBudget: number;

  @ApiProperty({
    description:
      'Trần TỔNG số token Gemini được sinh ra cho 1 lượt — thinking + câu trả lời hiển thị CÙNG CHIA SẺ quỹ này (đã kiểm chứng bằng test gọi API thật, KHÔNG PHẢI 2 quỹ cộng dồn riêng biệt). thinkingBudget đặt quá gần/vượt số này sẽ làm câu trả lời bị cắt cụt hoặc mất trắng — server sẽ từ chối nếu thinkingBudget > 75% giá trị này.',
    example: 8192,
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

  @ApiProperty({
    description:
      'Hướng dẫn phong cách trả lời tự viết tay (vd "Suy nghĩ đơn giản, đi thẳng vào trọng tâm") — LUÔN được ghép THÊM vào hướng dẫn độ dài tự động (quy đổi từ maxOutputTokens - thinkingBudget), không thay thế. Để trống nếu không cần.',
    required: false,
    example: 'Suy nghĩ đơn giản, đi thẳng vào trọng tâm.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  promptGuidance?: string;
}
