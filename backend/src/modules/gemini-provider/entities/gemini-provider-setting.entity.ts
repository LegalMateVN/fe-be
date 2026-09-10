import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { GeminiProvider } from '../enums/gemini-provider.enum';

// Bảng 1 dòng duy nhất (id luôn = 1, xem GeminiProviderService) — chọn kênh
// gọi Gemini cho TOÀN hệ thống (mọi user, mọi cuộc hội thoại): "ai_studio"
// (trừ tiền ví Prepay AI Studio) hay "vertex_ai" (trừ vào GCP Cloud credit,
// vd gói dùng thử $300). Đây là quyết định billing/hạ tầng của admin, không
// phải sở thích từng user — khác ThinkingLevel (nhiều preset, mỗi tin nhắn
// chọn 1 preset). Admin đổi ở đây có hiệu lực NGAY cho câu hỏi kế tiếp —
// GeminiProviderService.getCurrent() đọc sống từ DB mỗi request, không cache,
// và AI service cũng không cache provider trong tiến trình (build_genai_client
// nhận provider theo từng request).
@Entity('GeminiProviderSettings')
export class GeminiProviderSetting {
  @PrimaryColumn()
  id: number;

  @Column({
    type: 'enum',
    enum: GeminiProvider,
    default: GeminiProvider.AI_STUDIO,
  })
  provider: GeminiProvider;

  @UpdateDateColumn()
  updatedAt: Date;
}
