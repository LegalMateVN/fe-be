import { MigrationInterface, QueryRunner } from 'typeorm';

// Thêm 2 cột lưu tên model Gemini dùng để trả lời, RIÊNG theo từng provider
// (không phải 1 cột chung) — admin có thể muốn model khác nhau tuỳ kênh
// billing (vd model rẻ hơn cho AI Studio, model mạnh hơn cho Vertex AI khi
// đang có GCP credit). Chỉ model của provider ĐANG CHỌN (cột "provider" có
// sẵn) mới thực sự gửi cho AI service mỗi request — xem
// GeminiProviderService.getCurrentConfig() và AskRequest.gemini_model bên AI
// service (ai/src/schemas/ask.py). Mặc định "gemini-3.8-flash" — khớp đúng
// giá trị đang hardcode ở AI service trước khi có cột này (đã bỏ hardcode,
// xem ai/src/core/config.py::default_gemini_model).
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
