import { MigrationInterface, QueryRunner } from 'typeorm';

// List of Gemini models selectable in the AI Management page dropdown —
// used to be a hardcoded FE string array (MODEL_OPTIONS in
// ai-management/page.tsx, now removed), now a table so devs can add/edit/
// remove entries via API (GeminiModelAdminController) whenever Google
// ships a new model, without touching code + redeploying the FE. Seeded
// with the list that was already live, minus "gemini-2.5-pro" (dropped per
// an actual request at the time this table was created).
export class CreateGeminiModelsTable1700000000025 implements MigrationInterface {
  name = 'CreateGeminiModelsTable1700000000025';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "GeminiModels" (
        "id" SERIAL PRIMARY KEY,
        "name" character varying NOT NULL UNIQUE,
        "sortOrder" integer NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      INSERT INTO "GeminiModels" ("name", "sortOrder")
      VALUES
        ('gemini-2.5-flash', 1),
        ('gemini-3.5-flash', 2),
        ('gemini-3.6-flash', 3),
        ('gemini-3.7-flash', 4),
        ('gemini-3.8-flash', 5)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "GeminiModels"`);
  }
}
