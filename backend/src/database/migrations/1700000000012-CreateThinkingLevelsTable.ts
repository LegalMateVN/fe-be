import { MigrationInterface, QueryRunner } from 'typeorm';

// A table configuring the AI's "thinking" levels — full admin CRUD
// (add/edit/delete a level, change thinkingBudget) via
// ThinkingLevelModule. Seeds 3 levels, low/medium/high, matching the
// values that were hardcoded on the AI service before this table existed
// (thinking_budget_low/medium/high in ai/src/core/config.py — that
// hardcoding is now removed, this DB is the single source of truth).
export class CreateThinkingLevelsTable1700000000012
  implements MigrationInterface
{
  name = 'CreateThinkingLevelsTable1700000000012';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "ThinkingLevels" (
        "id" SERIAL PRIMARY KEY,
        "key" character varying NOT NULL UNIQUE,
        "labelVi" character varying NOT NULL,
        "labelEn" character varying NOT NULL,
        "thinkingBudget" integer NOT NULL,
        "sortOrder" integer NOT NULL DEFAULT 0,
        "isDefault" boolean NOT NULL DEFAULT false,
        "isActive" boolean NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      INSERT INTO "ThinkingLevels"
        ("key", "labelVi", "labelEn", "thinkingBudget", "sortOrder", "isDefault")
      VALUES
        ('low', 'Thấp', 'Low', 0, 1, false),
        ('medium', 'Trung bình', 'Medium', 1024, 2, true),
        ('high', 'Cao', 'High', 8192, 3, false)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "ThinkingLevels"`);
  }
}
