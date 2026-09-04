import { MigrationInterface, QueryRunner } from 'typeorm';

// Thêm trần riêng cho CÂU TRẢ LỜI hiển thị (Gemini max_output_tokens) — tách
// khỏi thinkingBudget (chỉ chặn phần "nghĩ" nội bộ). Cộng 2 cột này lại =
// tổng token AI được phép tự sinh ra cho 1 lượt trả lời.
export class AddMaxOutputTokensToThinkingLevels1700000000013
  implements MigrationInterface
{
  name = 'AddMaxOutputTokensToThinkingLevels1700000000013';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" ADD "maxOutputTokens" integer NOT NULL DEFAULT 2048`,
    );

    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "maxOutputTokens" = 1024 WHERE "key" = 'low'
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "maxOutputTokens" = 2048 WHERE "key" = 'medium'
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "maxOutputTokens" = 4096 WHERE "key" = 'high'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" DROP COLUMN "maxOutputTokens"`,
    );
  }
}
