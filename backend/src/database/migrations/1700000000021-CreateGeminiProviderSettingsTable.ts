import { MigrationInterface, QueryRunner } from 'typeorm';

// A single-row table (id is always = 1) — picks the Gemini calling channel
// (AI Studio API key vs Vertex AI/GCP credit) for the WHOLE system. Admin
// changes on the management page take effect IMMEDIATELY for the next
// question — not cached on either NestJS or the AI service (see
// GeminiProviderService.getCurrent() and build_genai_client on the AI
// service side, ai/src/core/genai_client.py).
export class CreateGeminiProviderSettingsTable1700000000021
  implements MigrationInterface
{
  name = 'CreateGeminiProviderSettingsTable1700000000021';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."geminiprovidersettings_provider_enum" AS ENUM('ai_studio', 'vertex_ai')`,
    );

    await queryRunner.query(`
      CREATE TABLE "GeminiProviderSettings" (
        "id" integer PRIMARY KEY,
        "provider" "public"."geminiprovidersettings_provider_enum" NOT NULL DEFAULT 'ai_studio',
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      INSERT INTO "GeminiProviderSettings" ("id", "provider") VALUES (1, 'ai_studio')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "GeminiProviderSettings"`);
    await queryRunner.query(
      `DROP TYPE "public"."geminiprovidersettings_provider_enum"`,
    );
  }
}
