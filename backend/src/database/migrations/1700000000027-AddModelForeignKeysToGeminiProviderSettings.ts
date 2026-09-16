import { MigrationInterface, QueryRunner } from 'typeorm';

// Turns GeminiProviderSettings.aiStudioModel/vertexAiModel from free-text
// columns into real FKs against GeminiModels — now that GeminiModels
// supports soft-disable (see AddIsActiveToGeminiModels, the previous
// migration), a model currently assigned here can be safely referenced by
// id: GeminiModelService.softDelete never removes the row, only hides it
// from new selections, so the FK can never dangle.
//
// Backfill safety: any existing string value that doesn't already match a
// row in GeminiModels (e.g. an admin once set it via a direct API call to
// something outside the curated dropdown list) is inserted as a new
// GeminiModels row FIRST, before resolving the FK — this preserves
// whatever model the system was actually answering with instead of
// silently switching it during migration.
export class AddModelForeignKeysToGeminiProviderSettings1700000000027 implements MigrationInterface {
  name = 'AddModelForeignKeysToGeminiProviderSettings1700000000027';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "GeminiProviderSettings"
      ADD "aiStudioModelId" integer,
      ADD "vertexAiModelId" integer
    `);

    await queryRunner.query(`
      INSERT INTO "GeminiModels" ("name", "sortOrder", "isActive")
      SELECT DISTINCT s."aiStudioModel", 0, true
      FROM "GeminiProviderSettings" s
      WHERE NOT EXISTS (
        SELECT 1 FROM "GeminiModels" m WHERE m."name" = s."aiStudioModel"
      )
    `);
    await queryRunner.query(`
      INSERT INTO "GeminiModels" ("name", "sortOrder", "isActive")
      SELECT DISTINCT s."vertexAiModel", 0, true
      FROM "GeminiProviderSettings" s
      WHERE NOT EXISTS (
        SELECT 1 FROM "GeminiModels" m WHERE m."name" = s."vertexAiModel"
      )
    `);

    await queryRunner.query(`
      UPDATE "GeminiProviderSettings" s
      SET "aiStudioModelId" = m."id"
      FROM "GeminiModels" m
      WHERE m."name" = s."aiStudioModel"
    `);
    await queryRunner.query(`
      UPDATE "GeminiProviderSettings" s
      SET "vertexAiModelId" = m."id"
      FROM "GeminiModels" m
      WHERE m."name" = s."vertexAiModel"
    `);

    await queryRunner.query(`
      ALTER TABLE "GeminiProviderSettings"
      ALTER COLUMN "aiStudioModelId" SET NOT NULL,
      ALTER COLUMN "vertexAiModelId" SET NOT NULL,
      ADD CONSTRAINT "FK_GeminiProviderSettings_aiStudioModelId"
        FOREIGN KEY ("aiStudioModelId") REFERENCES "GeminiModels"("id"),
      ADD CONSTRAINT "FK_GeminiProviderSettings_vertexAiModelId"
        FOREIGN KEY ("vertexAiModelId") REFERENCES "GeminiModels"("id"),
      DROP COLUMN "aiStudioModel",
      DROP COLUMN "vertexAiModel"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "GeminiProviderSettings"
      ADD "aiStudioModel" character varying,
      ADD "vertexAiModel" character varying
    `);

    await queryRunner.query(`
      UPDATE "GeminiProviderSettings" s
      SET "aiStudioModel" = m."name"
      FROM "GeminiModels" m
      WHERE m."id" = s."aiStudioModelId"
    `);
    await queryRunner.query(`
      UPDATE "GeminiProviderSettings" s
      SET "vertexAiModel" = m."name"
      FROM "GeminiModels" m
      WHERE m."id" = s."vertexAiModelId"
    `);

    await queryRunner.query(`
      ALTER TABLE "GeminiProviderSettings"
      ALTER COLUMN "aiStudioModel" SET NOT NULL,
      ALTER COLUMN "vertexAiModel" SET NOT NULL,
      ALTER COLUMN "aiStudioModel" SET DEFAULT 'gemini-3.8-flash',
      ALTER COLUMN "vertexAiModel" SET DEFAULT 'gemini-3.8-flash',
      DROP CONSTRAINT "FK_GeminiProviderSettings_aiStudioModelId",
      DROP CONSTRAINT "FK_GeminiProviderSettings_vertexAiModelId",
      DROP COLUMN "aiStudioModelId",
      DROP COLUMN "vertexAiModelId"
    `);
  }
}
