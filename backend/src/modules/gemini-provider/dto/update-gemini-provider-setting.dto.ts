import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, Matches } from 'class-validator';
import { t } from 'src/i18n/messages';
import { GeminiProvider } from '../enums/gemini-provider.enum';

// Matches a real Gemini model name (letters/digits/dots/hyphens, e.g.
// "gemini-2.5-flash", "gemini-3.8-flash-lite") — blocks stray characters
// from a bad paste/typo. Not a prompt-injection risk: this is a MODEL
// parameter for the SDK (`client.models.generate_content(model=...)`), it
// never lands in the prompt content sent to Gemini.
const MODEL_NAME_PATTERN = /^[a-zA-Z0-9](?:[a-zA-Z0-9.-]{1,98}[a-zA-Z0-9])?$/;

// Every field is optional — allows PATCHing just one provider's model
// (e.g. an admin finishes typing the Vertex AI model before actually
// switching to it) without having to send `provider` along every time.
export class UpdateGeminiProviderSettingDto {
  @ApiProperty({
    description: 'Kênh gọi Gemini áp dụng cho toàn hệ thống',
    enum: GeminiProvider,
    required: false,
  })
  @IsOptional()
  @IsEnum(GeminiProvider, {
    message: () => t('geminiProvider.providerInvalid'),
  })
  provider?: GeminiProvider;

  @ApiProperty({
    description:
      'Model Gemini dùng khi provider = ai_studio (vd "gemini-2.5-flash")',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Matches(MODEL_NAME_PATTERN, {
    message: () => t('geminiProvider.modelInvalid'),
  })
  aiStudioModel?: string;

  @ApiProperty({
    description: 'Model Gemini dùng khi provider = vertex_ai',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Matches(MODEL_NAME_PATTERN, {
    message: () => t('geminiProvider.modelInvalid'),
  })
  vertexAiModel?: string;
}
