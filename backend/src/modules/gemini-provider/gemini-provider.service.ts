import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GeminiProviderSetting } from './entities/gemini-provider-setting.entity';
import { GeminiProvider } from './enums/gemini-provider.enum';

// id cố định = luôn đúng 1 dòng cấu hình toàn hệ thống, không phải danh sách
// nhiều preset như ThinkingLevel.
const SETTING_ID = 1;

@Injectable()
export class GeminiProviderService {
  constructor(
    @InjectRepository(GeminiProviderSetting)
    private readonly repository: Repository<GeminiProviderSetting>,
  ) {}

  // Nguồn sự thật duy nhất cho "provider nào áp dụng cho request này" — đọc
  // sống từ DB mỗi lần gọi (không cache), để admin đổi ở trang quản trị có
  // hiệu lực ngay cho câu hỏi kế tiếp, không cần redeploy/restart AI service.
  // Migration seed sẵn dòng mặc định (xem
  // CreateGeminiProviderSettingsTable1700000000021), nhưng vẫn fallback
  // AI_STUDIO nếu vì lý do gì đó dòng đó chưa tồn tại.
  async getCurrent(): Promise<GeminiProvider> {
    const setting = await this.repository.findOneBy({ id: SETTING_ID });
    return setting?.provider ?? GeminiProvider.AI_STUDIO;
  }

  async update(provider: GeminiProvider): Promise<GeminiProviderSetting> {
    let setting = await this.repository.findOneBy({ id: SETTING_ID });
    if (!setting) {
      setting = this.repository.create({ id: SETTING_ID, provider });
    } else {
      setting.provider = provider;
    }
    return this.repository.save(setting);
  }
}
