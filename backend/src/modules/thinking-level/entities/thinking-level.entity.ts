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

  // Map thẳng sang max_output_tokens của Gemini — trần cho CÂU TRẢ LỜI hiển
  // thị (khác thinkingBudget, vốn chỉ chặn phần "nghĩ" nội bộ). Cộng 2 số
  // này = tổng token AI được phép tự sinh ra cho 1 lượt (không tính
  // promptTokens — phần đó do tài liệu/lịch sử quyết định, không giới hạn
  // được qua tham số này).
  @Column({ type: 'int' })
  maxOutputTokens: number;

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
