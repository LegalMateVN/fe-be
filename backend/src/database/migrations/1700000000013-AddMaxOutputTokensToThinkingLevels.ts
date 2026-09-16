import { MigrationInterface, QueryRunner } from 'typeorm';

// Adds a separate cap for the VISIBLE ANSWER (Gemini max_output_tokens) —
// split from thinkingBudget (which only caps the internal "thinking"
// part). These 2 columns added together = the total tokens the AI is
// allowed to generate for one answer turn.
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
