import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 012/013 seed sai giá trị mặc định cho 2 mức: "low" seed
// thinkingBudget=0 (tắt hẳn thinking — không đúng ý đồ ban đầu của mức
// "thấp", chỉ nên suy nghĩ ít chứ không tắt hẳn), và "high" bị NGƯỢC
// thinkingBudget/maxOutputTokens (8192/4096 — thinkingBudget VƯỢT
// maxOutputTokens, đúng lỗi mà comment trong
// ThinkingLevelService.assertValidTokenBudget mô tả: "mức Cao từng bị đặt
// thinkingBudget=8192 > maxOutputTokens=4096 ... gây câu trả lời bị hụt/mất
// trắng thật"). KHÔNG sửa lại migration 012/013 (đã chạy trên nhiều môi
// trường — sửa migration đã chạy không có tác dụng gì với DB đã migrate),
// mà thêm migration mới để mọi DB tạo mới từ đầu (xoá db tạo lại, deploy
// môi trường mới...) đều ra đúng giá trị ngay từ lúc seed.
//
// Đồng thời seed sẵn hướng dẫn phong cách trả lời (promptGuidance) cho cả 3
// mức — trước đây cột này luôn NULL sau khi tạo (migration 014 chỉ thêm
// cột, không seed nội dung), khiến AI chỉ dùng hướng dẫn độ dài tự động,
// không có định hướng phong cách theo từng mức.
export class FixThinkingLevelSeedDefaults1700000000016 implements MigrationInterface {
  name = 'FixThinkingLevelSeedDefaults1700000000016';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "thinkingBudget" = 256 WHERE "key" = 'low'
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels"
      SET "thinkingBudget" = 4096, "maxOutputTokens" = 8192
      WHERE "key" = 'high'
    `);

    // WHERE "promptGuidance" IS NULL — không ghi đè nếu admin đã tự chỉnh
    // tay trước khi migration này chạy.
    await queryRunner.query(`
      UPDATE "ThinkingLevels"
      SET "promptGuidance" = 'Suy nghĩ đơn giản, đi thẳng vào trọng tâm — nêu ngay quy định pháp luật áp dụng và kết luận, không cần liệt kê ngoại lệ hiếm gặp hay phân tích nhiều tình huống phụ.'
      WHERE "key" = 'low' AND "promptGuidance" IS NULL
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels"
      SET "promptGuidance" = 'Cân bằng giữa ngắn gọn và đầy đủ căn cứ — giải thích rõ điều khoản áp dụng và lý do, có thể nêu thêm 1-2 ngoại lệ quan trọng nếu liên quan trực tiếp đến câu hỏi, không cần đi sâu mọi trường hợp hiếm gặp.'
      WHERE "key" = 'medium' AND "promptGuidance" IS NULL
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels"
      SET "promptGuidance" = 'Phân tích sâu, đầy đủ nhiều khía cạnh — đối chiếu các điều khoản liên quan nếu có, nêu rõ ngoại lệ hoặc trường hợp đặc biệt, giải thích lập luận pháp lý dẫn tới kết luận thay vì chỉ nêu kết quả.'
      WHERE "key" = 'high' AND "promptGuidance" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "thinkingBudget" = 0 WHERE "key" = 'low'
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels"
      SET "thinkingBudget" = 8192, "maxOutputTokens" = 4096
      WHERE "key" = 'high'
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "promptGuidance" = NULL
      WHERE "key" IN ('low', 'medium', 'high')
    `);
  }
}
