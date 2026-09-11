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

  // Tên model Gemini thật sự dùng để trả lời (vd "gemini-2.5-flash",
  // "gemini-3.8-flash") — lưu RIÊNG theo từng provider (không phải 1 cột
  // chung) vì admin có thể muốn dùng model khác nhau tuỳ kênh billing (vd
  // model rẻ hơn cho AI Studio, model mạnh hơn cho Vertex AI đang có GCP
  // credit). Chỉ model của provider ĐANG CHỌN (cột `provider` ở trên) mới
  // thực sự được gửi cho AI service — xem GeminiProviderService.getCurrent().
  // Text tự do (không phải enum) vì model Google ra mắt liên tục, không thể
  // liệt kê hết trước — validate tối thiểu ở DTO, không phải rủi ro tiêm
  // prompt (đây là tham số model cho SDK, không lọt vào nội dung prompt).
  @Column({ default: 'gemini-3.8-flash' })
  aiStudioModel: string;

  @Column({ default: 'gemini-3.8-flash' })
  vertexAiModel: string;

  @UpdateDateColumn()
  updatedAt: Date;
}
