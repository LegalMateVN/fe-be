import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GeminiProviderSetting } from './entities/gemini-provider-setting.entity';
import { GeminiProvider } from './enums/gemini-provider.enum';

// id cố định = luôn đúng 1 dòng cấu hình toàn hệ thống, không phải danh sách
// nhiều preset như ThinkingLevel.
const SETTING_ID = 1;
const DEFAULT_MODEL = 'gemini-3.8-flash';

// provider + model THẬT SỰ áp dụng cho request kế tiếp — model được chọn
// theo ĐÚNG provider đang active (aiStudioModel hoặc vertexAiModel), không
// phải cả 2.
export interface ResolvedGeminiConfig {
  provider: GeminiProvider;
  model: string;
}

export interface UpdateGeminiProviderSettingInput {
  provider?: GeminiProvider;
  aiStudioModel?: string;
  vertexAiModel?: string;
}

@Injectable()
export class GeminiProviderService {
  constructor(
    @InjectRepository(GeminiProviderSetting)
    private readonly repository: Repository<GeminiProviderSetting>,
  ) {}

  // Đọc TOÀN BỘ setting (provider hiện chọn + model riêng của CẢ 2 provider)
  // — dùng cho trang admin hiển thị/sửa đồng thời cả 2 thẻ. Không tự ý ghi
  // vào DB nếu chưa có dòng nào (tránh side-effect trong 1 lệnh GET) — trả
  // về giá trị mặc định an toàn, dòng thật sẽ được tạo ở lần update() đầu.
  async getSetting(): Promise<GeminiProviderSetting> {
    const setting = await this.repository.findOneBy({ id: SETTING_ID });
    if (setting) return setting;
    return this.repository.create({
      id: SETTING_ID,
      provider: GeminiProvider.AI_STUDIO,
      aiStudioModel: DEFAULT_MODEL,
      vertexAiModel: DEFAULT_MODEL,
    });
  }

  // Nguồn sự thật duy nhất cho "provider + model nào áp dụng cho request
  // này" — dùng bởi ChatMessagesService trước khi gọi AI service. Đọc sống
  // từ DB mỗi lần gọi (không cache), để admin đổi provider HOẶC model ở
  // trang quản trị có hiệu lực ngay cho câu hỏi kế tiếp, không cần
  // redeploy/restart AI service.
  async getCurrentConfig(): Promise<ResolvedGeminiConfig> {
    const setting = await this.getSetting();
    const model =
      setting.provider === GeminiProvider.VERTEX_AI
        ? setting.vertexAiModel
        : setting.aiStudioModel;
    return { provider: setting.provider, model };
  }

  async update(
    input: UpdateGeminiProviderSettingInput,
  ): Promise<GeminiProviderSetting> {
    let setting = await this.repository.findOneBy({ id: SETTING_ID });
    if (!setting) {
      setting = this.repository.create({ id: SETTING_ID });
    }
    if (input.provider !== undefined) setting.provider = input.provider;
    if (input.aiStudioModel !== undefined) {
      setting.aiStudioModel = input.aiStudioModel;
    }
    if (input.vertexAiModel !== undefined) {
      setting.vertexAiModel = input.vertexAiModel;
    }
    return this.repository.save(setting);
  }
}
