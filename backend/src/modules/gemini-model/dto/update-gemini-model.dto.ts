import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { t } from 'src/i18n/messages';

const MODEL_NAME_PATTERN = /^[a-zA-Z0-9](?:[a-zA-Z0-9.-]{1,98}[a-zA-Z0-9])?$/;

export class UpdateGeminiModelDto {
  @ApiProperty({
    description: 'Tên model Gemini (vd "gemini-3.8-flash")',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Matches(MODEL_NAME_PATTERN, {
    message: () => t('geminiModel.nameInvalid'),
  })
  name?: string;

  @ApiProperty({
    description: 'Thứ tự hiển thị trong dropdown',
    required: false,
  })
  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @ApiProperty({
    description:
      'Ẩn/hiện khỏi các lựa chọn MỚI trong dropdown — dùng để bật lại 1 model đã tạm ngưng',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
