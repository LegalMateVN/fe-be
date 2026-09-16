import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { t } from 'src/i18n/messages';

// Same pattern as UpdateGeminiProviderSettingDto.MODEL_NAME_PATTERN
// (letters/digits/dot/hyphen, e.g. "gemini-2.5-flash") — blocks stray
// characters from a bad paste/typo, not a prompt-injection risk (this is a
// model parameter for the SDK, never part of the prompt content).
const MODEL_NAME_PATTERN = /^[a-zA-Z0-9](?:[a-zA-Z0-9.-]{1,98}[a-zA-Z0-9])?$/;

export class CreateGeminiModelDto {
  @ApiProperty({ description: 'Tên model Gemini (vd "gemini-3.8-flash")' })
  @IsString()
  @MaxLength(100)
  @Matches(MODEL_NAME_PATTERN, {
    message: () => t('geminiModel.nameInvalid'),
  })
  name: string;

  @ApiProperty({
    description: 'Thứ tự hiển thị trong dropdown',
    required: false,
  })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}
