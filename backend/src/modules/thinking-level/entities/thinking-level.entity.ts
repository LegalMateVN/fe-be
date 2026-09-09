import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

// Admin CRUD toàn quyền số lượng mức + ngưỡng token — KHÔNG còn cố định
// đúng 3 mức low/medium/high như bản đầu. `key` chỉ còn là 1 slug nội bộ
// (để phân biệt/log), UI và AI service đều dựa vào `id` (xem
// ChatMessage.thinkingLevelId) và thinkingBudget, không giả định key nào
// tồn tại.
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

  // Map thẳng sang thinking_config.thinking_budget của Gemini (AI service) —
  // 0 = tắt hẳn thinking, xem ai/src/services/generation_service.py.
  @Column({ type: 'int' })
  thinkingBudget: number;

  // Map thẳng sang max_output_tokens của Gemini — trần TỔNG cho 1 lượt,
  // thinkingBudget và câu trả lời hiển thị CÙNG CHIA SẺ quỹ này (đã kiểm
  // chứng bằng test gọi Gemini API thật — KHÔNG PHẢI 2 quỹ cộng dồn riêng
  // biệt như tưởng ban đầu). thinkingBudget phải nhỏ hơn hẳn giá trị này —
  // xem ThinkingLevelService.assertValidTokenBudget (chặn ở tầng service).
  @Column({ type: 'int' })
  maxOutputTokens: number;

  // Hướng dẫn phong cách trả lời admin tự viết tay (vd "Suy nghĩ đơn giản,
  // đi thẳng vào trọng tâm") — optional, LUÔN được AI service ghép THÊM vào
  // hướng dẫn độ dài tự động (quy đổi từ maxOutputTokens - thinkingBudget),
  // không thay thế. null = chỉ dùng hướng dẫn độ dài tự động. Xem
  // GenerationService._build_length_guidance bên AI service.
  @Column({ type: 'text', nullable: true })
  promptGuidance: string | null;

  // Thứ tự hiển thị trong bộ chọn ở composer — không suy từ thinkingBudget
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
