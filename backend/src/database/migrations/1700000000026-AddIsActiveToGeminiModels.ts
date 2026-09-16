import { MigrationInterface, QueryRunner } from 'typeorm';

// Adds soft-disable support to GeminiModels ahead of turning
// GeminiProviderSetting.aiStudioModel/vertexAiModel into real FKs (see
// AddModelForeignKeysToGeminiProviderSettings, the next migration) — once
// that FK exists, a model currently assigned there can never be hard-
// deleted without breaking it, so GeminiModelService.softDelete now just
// flips this flag instead.
export class AddIsActiveToGeminiModels1700000000026 implements MigrationInterface {
  name = 'AddIsActiveToGeminiModels1700000000026';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "GeminiModels"
      ADD "isActive" boolean NOT NULL DEFAULT true
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "GeminiModels" DROP COLUMN "isActive"
    `);
  }
}
