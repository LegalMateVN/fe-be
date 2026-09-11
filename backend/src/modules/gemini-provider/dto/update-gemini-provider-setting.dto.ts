import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, Matches } from 'class-validator';
import { t } from 'src/i18n/messages';
import { GeminiProvider } from '../enums/gemini-provider.enum';

// Khớp tên model Gemini thật (chữ/số/dấu chấm/gạch ngang, vd
// "gemini-2.5-flash", "gemini-3.8-flash-lite") — chặn ký tự lạ do dán nhầm/
// gõ sai. Không phải rủi ro tiêm prompt: đây là tham số MODEL cho SDK
// (`client.models.generate_content(model=...)`), không lọt vào nội dung
// prompt gửi cho Gemini.
const MODEL_NAME_PATTERN = /^[a-zA-Z0-9](?:[a-zA-Z0-9.-]{1,98}[a-zA-Z0-9])?$/;

// Tất cả field đều optional — cho phép PATCH chỉ riêng model của 1 provider
// (vd admin gõ xong model cho Vertex AI trước khi thật sự chuyển sang dùng
// nó) mà không bắt buộc phải gửi kèm `provider` mỗi lần.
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
