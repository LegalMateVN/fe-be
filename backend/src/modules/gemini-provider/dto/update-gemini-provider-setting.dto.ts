import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional } from 'class-validator';
import { t } from 'src/i18n/messages';
import { GeminiProvider } from '../enums/gemini-provider.enum';

// Every field is optional — allows PATCHing just one provider's model
// (e.g. an admin finishes picking the Vertex AI model before actually
// switching to it) without having to send `provider` along every time.
// The model fields are now GeminiModels row ids (a real FK, see
// AddModelForeignKeysToGeminiProviderSettings) rather than a free-text
// name — GeminiProviderService.update() validates the id actually exists
// via GeminiModelService.findOneOrThrow() before saving.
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
    description: 'Id trong bảng GeminiModels dùng khi provider = ai_studio',
    required: false,
  })
  @IsOptional()
  @IsInt()
  aiStudioModelId?: number;

  @ApiProperty({
    description: 'Id trong bảng GeminiModels dùng khi provider = vertex_ai',
    required: false,
  })
  @IsOptional()
  @IsInt()
  vertexAiModelId?: number;
}
