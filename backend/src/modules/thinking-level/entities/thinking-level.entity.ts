import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ResponseStyle } from '../enums/response-style.enum';

// Admin CRUD toàn quyền số lượng mức + ngưỡng token — KHÔNG còn cố định
// đúng 3 mức low/medium/high như bản đầu. `key` chỉ còn là 1 slug nội bộ
// (để phân biệt/log), UI và AI service đều dựa vào `id`, không giả định key
// nào tồn tại (xem ChatMessage.thinkingLevelId).
@Entity('ThinkingLevels')
export class ThinkingLevel {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  key: string;

  @Column()
  labelVi: string;

  @Column()
  labelEn: string;

  // Map thẳng sang max_output_tokens của Gemini — trần TỔNG AN TOÀN DUY NHẤT
  // cho 1 lượt (thinking_config luôn AUTOMATIC, thinking_budget=-1, không ép
  // trần riêng cho thinking nữa — đã benchmark thật: ép trần cứng dễ khiến
  // model bị cắt suy nghĩ giữa chừng hơn để tự động + trần này đủ rộng).
  // Sàn tối thiểu an toàn đã benchmark: 4096 — thấp hơn dễ bị cắt cụt câu
  // trả lời với câu hỏi khó. Xem GenerationService.generate_answer bên AI
  // service.
  @Column({ type: 'int' })
  maxOutputTokens: number;

  // Số từ MỤC TIÊU cho câu trả lời — dùng để build câu hướng dẫn độ dài
  // trong system prompt (xem GenerationService._build_length_guidance bên AI
  // service), ĐỘC LẬP với maxOutputTokens (không còn quy đổi qua token nữa
  // vì thinking không còn trần cụ thể để trừ ra). Đã benchmark thật: chỉ dẫn
  // số từ CỤ THỂ mới điều khiển được độ dài câu trả lời cuối đáng tin cậy
  // (chỉ dẫn định tính như "ngắn gọn" không ổn định).
  @Column({ type: 'int' })
  targetWords: number;

  // Phong cách trả lời — ENUM CỐ ĐỊNH (không phải text tự do như
  // promptGuidance trước đây, tránh rủi ro tiêm prompt qua field admin tự
  // viết tay) — LUÔN được AI service ghép THÊM vào hướng dẫn độ dài tự động,
  // không thay thế. Xem ResponseStyle + GenerationService.STYLE_PROMPT_FRAGMENTS.
  @Column({ type: 'enum', enum: ResponseStyle, default: ResponseStyle.NEUTRAL })
  styleKey: ResponseStyle;

  // Thứ tự hiển thị trong bộ chọn ở composer — không suy từ maxOutputTokens
  // vì admin có thể muốn sắp xếp khác thứ tự giá trị token.
  @Column({ type: 'int', default: 0 })
  sortOrder: number;

  // Dùng khi client không gửi thinkingLevelId, hoặc id gửi lên không hợp lệ/
  // đã bị vô hiệu hoá — CHỈ đúng 1 dòng được true tại một thời điểm, tự đảm
  // bảo trong ThinkingLevelService.setDefault(), không phải constraint DB.
  @Column({ default: false })
  isDefault: boolean;

  // Soft-disable: ẩn khỏi bộ chọn (findAllActive) nhưng vẫn giữ lại để các
  // message cũ tham chiếu thinkingLevelId không bị mất dữ liệu liên kết.
  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
