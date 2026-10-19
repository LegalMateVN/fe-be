import { MigrationInterface, QueryRunner } from 'typeorm';

// Admin-managed catalog of legal practice areas. Lawyers pick theirs
// (LawyerPracticeAreas), services belong to one (step 3), and the AI
// assistant will later map an unanswerable question to one to suggest
// lawyers (step 9). Rows are never hard-deleted once referenced — admins
// toggle isActive instead.
export class CreatePracticeAreasTable1700000000030 implements MigrationInterface {
  name = 'CreatePracticeAreasTable1700000000030';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "PracticeAreas" (
        "id" SERIAL PRIMARY KEY,
        "name" character varying NOT NULL UNIQUE,
        "nameEn" character varying NOT NULL,
        "slug" character varying NOT NULL UNIQUE,
        "description" text,
        "sortOrder" integer NOT NULL DEFAULT 0,
        "isActive" boolean NOT NULL DEFAULT true,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      INSERT INTO "PracticeAreas" ("name", "nameEn", "slug", "sortOrder")
      VALUES
        ('Dân sự', 'Civil law', 'dan-su', 1),
        ('Hình sự', 'Criminal law', 'hinh-su', 2),
        ('Hôn nhân và gia đình', 'Marriage and family', 'hon-nhan-gia-dinh', 3),
        ('Đất đai', 'Land law', 'dat-dai', 4),
        ('Lao động', 'Labor law', 'lao-dong', 5),
        ('Doanh nghiệp', 'Corporate law', 'doanh-nghiep', 6),
        ('Thừa kế', 'Inheritance', 'thua-ke', 7),
        ('Hành chính', 'Administrative law', 'hanh-chinh', 8),
        ('Sở hữu trí tuệ', 'Intellectual property', 'so-huu-tri-tue', 9),
        ('Thuế', 'Tax law', 'thue', 10)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "PracticeAreas"`);
  }
}
