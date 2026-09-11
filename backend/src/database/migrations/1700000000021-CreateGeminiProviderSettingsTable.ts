import { MigrationInterface, QueryRunner } from 'typeorm';

// Bảng 1 dòng duy nhất (id luôn = 1) — chọn kênh gọi Gemini (AI Studio API
// key vs Vertex AI/GCP credit) cho TOÀN hệ thống. Admin đổi ở trang quản trị
// có hiệu lực NGAY cho câu hỏi kế tiếp — không cache ở NestJS lẫn AI service
// (xem GeminiProviderService.getCurrent() và build_genai_client bên AI
// service, ai/src/core/genai_client.py).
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
