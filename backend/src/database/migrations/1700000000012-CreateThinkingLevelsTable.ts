import { MigrationInterface, QueryRunner } from 'typeorm';

// Bảng cấu hình mức độ "suy nghĩ" của AI — admin CRUD toàn quyền (thêm/sửa/
// xoá mức, đổi thinkingBudget) qua ThinkingLevelModule. Seed sẵn 3 mức
// low/medium/high khớp giá trị đã hardcode ở AI service trước khi có bảng
// này (thinking_budget_low/medium/high trong ai/src/core/config.py — đã bỏ
// hardcode đó, DB này giờ là nguồn duy nhất).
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
