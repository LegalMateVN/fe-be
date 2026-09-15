import { MigrationInterface, QueryRunner } from 'typeorm';

// Drops thinkingBudget entirely — really benchmarked (many real calls to
// the Gemini API, not guesswork): forcing a hard cap on the "thinking"
// step (thinking_config.thinking_budget) easily gets the model's thinking
// CUT OFF mid-way on a hard question (the model was observed using 95%+
// of the cap on thinking alone, leaving the visible answer empty or just
// a few words). The AI service now always uses thinking_budget=-1
// (AUTOMATIC, letting Gemini decide) — maxOutputTokens becomes the ONLY
// SAFETY cap, and must be generous enough (the benchmarked minimum floor:
// 4096) to avoid truncation.
//
// promptGuidance (free text hand-written by an admin) becomes styleKey (a
// fixed enum with prompts written by devs — see
// ai/src/services/generation_service.py::STYLE_PROMPT_FRAGMENTS) — avoids
// the prompt-injection risk of an admin-authored field.
//
// Adds targetWords: length guidance is now based directly on a target
// word count (no longer derived from max_output_tokens - thinking_budget,
// since thinking no longer has a specific cap to subtract from) — keeps
// the EXACT SAME target word count per length preset (150/300/.../1200)
// as before, not changing the existing intent, only safely raising the
// token ceiling below.
export class ReplaceThinkingBudgetWithTargetWordsAndStyle1700000000019
  implements MigrationInterface
{
  name = 'ReplaceThinkingBudgetWithTargetWordsAndStyle1700000000019';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."thinkinglevels_stylekey_enum" AS ENUM('neutral', 'formal', 'friendly')`,
    );
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" ADD "styleKey" "public"."thinkinglevels_stylekey_enum" NOT NULL DEFAULT 'neutral'`,
    );
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" ADD "targetWords" integer NOT NULL DEFAULT 300`,
    );

    // Raises the safety floor for every level currently below 4096 — does
    // NOT touch a level already >= 4096 (the admin may have set it by
    // hand).
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "maxOutputTokens" = 4096 WHERE "maxOutputTokens" < 4096`,
    );
    // "medium"/"high" need their OWN headroom, different from "low" — if
    // left on one shared cap, the two levels would only differ in
    // targetWords (a guideline WITHIN the prompt), with nothing guaranteeing
    // the model strictly follows it (really observed: medium target=300
    // produced 128 words, almost the same as low target=150 producing 130
    // words — a correspondingly wider cap gives the model "room" to
    // actually write longer when needed). Matches the
    // "Balanced"/"Detailed" presets in LENGTH_PRESETS
    // (frontend/app/admin/(protected)/thinking-levels/page.tsx).
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "maxOutputTokens" = 8192 WHERE "key" = 'medium'`,
    );
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "maxOutputTokens" = 16384 WHERE "key" = 'high'`,
    );

    // Keeps the exact old target word count per level (see the old
    // LENGTH_PRESETS at
    // frontend/app/admin/(protected)/thinking-levels/page.tsx) — doesn't
    // change the existing length intent.
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "targetWords" = 150 WHERE "key" = 'low'`,
    );
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "targetWords" = 300 WHERE "key" = 'medium'`,
    );
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "targetWords" = 1200 WHERE "key" = 'high'`,
    );

    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" DROP COLUMN "thinkingBudget"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" DROP COLUMN "promptGuidance"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" ADD "promptGuidance" text`,
    );
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" ADD "thinkingBudget" integer NOT NULL DEFAULT 0`,
    );

    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "thinkingBudget" = "maxOutputTokens" / 2`,
    );
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "maxOutputTokens" = 1024 WHERE "key" = 'low'`,
    );
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "maxOutputTokens" = 2048 WHERE "key" = 'medium'`,
    );
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "maxOutputTokens" = 8192, "thinkingBudget" = 4096 WHERE "key" = 'high'`,
    );

    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" DROP COLUMN "targetWords"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" DROP COLUMN "styleKey"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."thinkinglevels_stylekey_enum"`,
    );
  }
}
