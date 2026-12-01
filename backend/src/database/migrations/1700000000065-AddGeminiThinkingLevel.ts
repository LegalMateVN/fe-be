import { MigrationInterface, QueryRunner } from 'typeorm';

// ThinkingLevels.geminiThinkingLevel: Gemini's own thinking level for each
// level of the composer's picker. Until now every level thought
// automatically (thinking_budget=-1), so "Thấp" thought as long as "Cao"
// (median ~3-4k thinking tokens, 15-40 s before the first word) and only
// the answer's length differed. Seeded low -> low, medium -> medium; high
// and any admin-made level stay null = automatic, the old behaviour.
export class AddGeminiThinkingLevel1700000000065 implements MigrationInterface {
  name = 'AddGeminiThinkingLevel1700000000065';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."thinkinglevels_geminithinkinglevel_enum" AS ENUM('minimal', 'low', 'medium', 'high')`,
    );
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" ADD "geminiThinkingLevel" "public"."thinkinglevels_geminithinkinglevel_enum" DEFAULT NULL`,
    );
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "geminiThinkingLevel" = 'low' WHERE "key" = 'low'`,
    );
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "geminiThinkingLevel" = 'medium' WHERE "key" = 'medium'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" DROP COLUMN "geminiThinkingLevel"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."thinkinglevels_geminithinkinglevel_enum"`,
    );
  }
}
