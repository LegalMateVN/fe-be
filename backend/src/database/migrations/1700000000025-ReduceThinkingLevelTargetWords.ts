import { MigrationInterface, QueryRunner } from 'typeorm';

// Lowers targetWords for the 3 seeded levels (low/medium/high) — real
// measurement confirmed targetWords directly affects "generate" time even
// while thinking_config stays AUTOMATIC (thinking_budget=-1): for the same
// kind of question, "Low" (150 words) took ~13s, "Medium" (300 words) took
// ~21-26s — see latency-optimization-notes.md (ai repo), the
// "target_words measurably affects generate time" section. Previously the
// admin could ONLY pick between the fixed marks in LENGTH_PRESETS
// (frontend/app/admin/(protected)/ai-management/page.tsx) — 100 words (or
// any number not matching a mark) couldn't be selected via the UI, so the
// mark for each preset had to be lowered directly.
//
// ONLY changes targetWords, does NOT touch maxOutputTokens — the token cap
// stays as-is (not lowered along with it) because a lower targetWords with
// the same generous cap only makes truncation risk
// (finish_reason=MAX_TOKENS, see migration 022
// RaiseThinkingLevelTokenCeilings) SAFER, never the other way around.
//
// The "targetWords" = <known old value> condition ensures the value isn't
// lowered if the admin already manually changed it away from migration
// 019/016's number (confirmed before writing this migration: real
// production data at the time of writing still matched exactly
// 150/300/900 — untouched by hand), preserving the same cautious spirit as
// the earlier ThinkingLevels migrations.
export class ReduceThinkingLevelTargetWords1700000000025
  implements MigrationInterface
{
  name = 'ReduceThinkingLevelTargetWords1700000000025';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "targetWords" = 100
      WHERE "key" = 'low' AND "targetWords" = 150
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "targetWords" = 200
      WHERE "key" = 'medium' AND "targetWords" = 300
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "targetWords" = 600
      WHERE "key" = 'high' AND "targetWords" = 900
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "targetWords" = 150
      WHERE "key" = 'low' AND "targetWords" = 100
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "targetWords" = 300
      WHERE "key" = 'medium' AND "targetWords" = 200
    `);
    await queryRunner.query(`
      UPDATE "ThinkingLevels" SET "targetWords" = 900
      WHERE "key" = 'high' AND "targetWords" = 600
    `);
  }
}
