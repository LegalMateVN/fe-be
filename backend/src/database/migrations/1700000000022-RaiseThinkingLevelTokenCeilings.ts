import { MigrationInterface, QueryRunner } from 'typeorm';

// Nâng trần maxOutputTokens cho 3 mức seed sẵn (low/medium/high) — đã
// benchmark thật trên traffic thật: thinking_budget=-1 (AUTOMATIC) có thể ăn
// tới ~96% trần cũ chỉ cho phần suy nghĩ ẩn (vd ghi nhận
// thinkingTokens=15728/16384 ở mức "Cao"), khiến câu trả lời hiển thị bị cắt
// cụt giữa chừng (finish_reason=MAX_TOKENS, xem log AI service) — kể cả ở
// mức "Thấp" khi câu hỏi truy hồi ra nhiều tài liệu (promptTokens lớn khiến
// model suy nghĩ nhiều hơn, bất kể mức yêu cầu trả lời ngắn hay dài).
//
// Trước đây fix trực tiếp bằng SQL tay trên từng môi trường (không qua
// migration) — DB tạo mới từ đầu (deploy môi trường mới) sẽ chỉ dừng ở giá
// trị cũ của migration 019 nếu không có migration này. Điều kiện
// "maxOutputTokens" < X đảm bảo không hạ giá trị nếu admin đã tự chỉnh tay
// cao hơn con số mới, giữ đúng tinh thần migration 019.
export class RaiseThinkingLevelTokenCeilings1700000000022
  implements MigrationInterface
{
  name = 'RaiseThinkingLevelTokenCeilings1700000000022';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "maxOutputTokens" = 8192
      WHERE "key" = 'low' AND "maxOutputTokens" < 8192
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "maxOutputTokens" = 16384
      WHERE "key" = 'medium' AND "maxOutputTokens" < 16384
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "maxOutputTokens" = 32768
      WHERE "key" = 'high' AND "maxOutputTokens" < 32768
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "maxOutputTokens" = 4096 WHERE "key" = 'low'
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "maxOutputTokens" = 8192 WHERE "key" = 'medium'
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "maxOutputTokens" = 16384 WHERE "key" = 'high'
    `);
  }
}
