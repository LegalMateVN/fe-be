import { MigrationInterface, QueryRunner } from 'typeorm';

// Raises the maxOutputTokens cap for the 3 seeded levels (low/medium/high)
// — really benchmarked on real traffic: thinking_budget=-1 (AUTOMATIC) can
// eat up to ~96% of the old cap on hidden thinking alone (e.g. observed
// thinkingTokens=15728/16384 on the "High" level), truncating the visible
// answer mid-way (finish_reason=MAX_TOKENS, see the AI service logs) —
// even on "Low" when a question retrieves a lot of documents
// (large promptTokens make the model think more, regardless of whether a
// short or long answer was requested).
//
// Previously fixed by hand with direct SQL per environment (not through a
// migration) — a freshly created DB (deploying a new environment) would be
// stuck at migration 019's old value without this migration. The
// "maxOutputTokens" < X condition ensures the value isn't lowered if the
// admin already manually set it higher than the new number, preserving
// migration 019's same spirit.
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
