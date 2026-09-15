import { MigrationInterface, QueryRunner } from 'typeorm';

// Adds 2 columns storing the Gemini model name used to answer, SEPARATELY
// per provider (not one shared column) — the admin may want a different
// model depending on the billing channel (e.g. a cheaper model for AI
// Studio, a stronger model for Vertex AI while GCP credit is available).
// Only the model of the CURRENTLY SELECTED provider (the existing
// "provider" column) is actually sent to the AI service on each request —
// see GeminiProviderService.getCurrentConfig() and
// AskRequest.gemini_model on the AI service side (ai/src/schemas/ask.py).
// Defaults to "gemini-3.8-flash" — matching the value that was hardcoded
// on the AI service before this column existed (hardcoding since removed,
// see ai/src/core/config.py::default_gemini_model).
export class AddModelColumnsToGeminiProviderSettings1700000000024 implements MigrationInterface {
  name = 'AddModelColumnsToGeminiProviderSettings1700000000024';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "GeminiProviderSettings"
      ADD "aiStudioModel" character varying NOT NULL DEFAULT 'gemini-3.8-flash'
    `);
    await queryRunner.query(`
      ALTER TABLE "GeminiProviderSettings"
      ADD "vertexAiModel" character varying NOT NULL DEFAULT 'gemini-3.8-flash'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "GeminiProviderSettings" DROP COLUMN "vertexAiModel"`,
    );
    await queryRunner.query(
      `ALTER TABLE "GeminiProviderSettings" DROP COLUMN "aiStudioModel"`,
    );
  }
}
