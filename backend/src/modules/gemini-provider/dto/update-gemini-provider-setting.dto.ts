import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { t } from 'src/i18n/messages';
import { GeminiProvider } from '../enums/gemini-provider.enum';

export class UpdateGeminiProviderSettingDto {
  @ApiProperty({
    description: 'Kênh gọi Gemini áp dụng cho toàn hệ thống',
    enum: GeminiProvider,
  })
  @IsEnum(GeminiProvider, {
    message: () => t('geminiProvider.providerInvalid'),
  })
  provider: GeminiProvider;
}
