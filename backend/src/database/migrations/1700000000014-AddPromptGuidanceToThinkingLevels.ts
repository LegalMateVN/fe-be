import { MigrationInterface, QueryRunner } from 'typeorm';

// Hướng dẫn phong cách trả lời admin tự viết tay cho từng mức (vd "Suy nghĩ
// đơn giản, đi thẳng vào trọng tâm") — optional, LUÔN được AI service ghép
// THÊM vào hướng dẫn độ dài tự động (quy đổi từ maxOutputTokens -
// thinkingBudget), không thay thế. NULL = chỉ dùng hướng dẫn độ dài tự động.
// Xem GenerationService._build_length_guidance bên AI service.
export class AddPromptGuidanceToThinkingLevels1700000000014
  implements MigrationInterface
{
  name = 'AddPromptGuidanceToThinkingLevels1700000000014';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" ADD "promptGuidance" text`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" DROP COLUMN "promptGuidance"`,
    );
  }
}
