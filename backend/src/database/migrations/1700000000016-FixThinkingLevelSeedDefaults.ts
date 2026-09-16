import { MigrationInterface, QueryRunner } from 'typeorm';

// Migrations 012/013 seeded the wrong default values for 2 levels: "low"
// seeded thinkingBudget=0 (fully disabling thinking — not the original
// intent of the "low" level, which should think a little, not disable it
// entirely), and "high" had thinkingBudget/maxOutputTokens REVERSED
// (8192/4096 — thinkingBudget EXCEEDING maxOutputTokens, exactly the bug
// described in ThinkingLevelService.assertValidTokenBudget's comment:
// "the High level was once set to thinkingBudget=8192 >
// maxOutputTokens=4096 ... causing answers to really come back
// truncated/empty"). Does NOT fix migrations 012/013 themselves (they've
// already run in several environments — editing an already-run migration
// has no effect on a DB that's already migrated), instead adds a new
// migration so every freshly created DB (DB wiped and recreated, a new
// environment deploy...) gets the correct value right from the seed.
//
// Also seeds the answer-style guidance (promptGuidance) for all 3 levels
// — this column used to always be NULL after creation (migration 014 only
// added the column, without seeding content), leaving the AI with only
// the automatic length guidance and no per-level style direction.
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

    // WHERE "promptGuidance" IS NULL — doesn't overwrite it if the admin
    // already edited it by hand before this migration runs.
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
