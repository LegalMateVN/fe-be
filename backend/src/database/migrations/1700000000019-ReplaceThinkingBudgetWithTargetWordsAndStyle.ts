import { MigrationInterface, QueryRunner } from 'typeorm';

// Bỏ hẳn thinkingBudget — đã benchmark thật (gọi Gemini API thật nhiều lần,
// không phải suy đoán): ép trần cứng cho bước "suy nghĩ" (thinking_config.
// thinking_budget) dễ khiến model bị CẮT CỤT suy nghĩ giữa chừng với câu hỏi
// khó (từng thấy model dùng hết 95%+ trần chỉ cho thinking, câu trả lời hiển
// thị mất trắng hoặc chỉ còn vài chữ). AI service giờ luôn dùng
// thinking_budget=-1 (AUTOMATIC, để Gemini tự quyết định) — maxOutputTokens
// trở thành trần AN TOÀN DUY NHẤT, phải đủ rộng (sàn tối thiểu đã benchmark:
// 4096) để không bị cắt cụt.
//
// promptGuidance (text tự do admin viết tay) đổi thành styleKey (enum cố
// định do dev viết prompt — xem ai/src/services/generation_service.py::
// STYLE_PROMPT_FRAGMENTS) — tránh rủi ro tiêm prompt qua field admin.
//
// Thêm targetWords: hướng dẫn độ dài giờ dựa trực tiếp trên số từ mục tiêu
// (không còn quy đổi từ max_output_tokens - thinking_budget, vì thinking
// không còn trần cụ thể để trừ ra nữa) — giữ ĐÚNG số từ mục tiêu cũ theo
// từng preset độ dài (150/300/.../1200) để không đổi ý đồ đang có, chỉ nâng
// token ceiling bên dưới lên an toàn.
export class ReplaceThinkingBudgetWithTargetWordsAndStyle1700000000019
  implements MigrationInterface
{
  name = 'ReplaceThinkingBudgetWithTargetWordsAndStyle1700000000019';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."thinkinglevels_stylekey_enum" AS ENUM('neutral', 'formal', 'friendly')`,
    );
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" ADD "styleKey" "public"."thinkinglevels_stylekey_enum" NOT NULL DEFAULT 'neutral'`,
    );
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" ADD "targetWords" integer NOT NULL DEFAULT 300`,
    );

    // Nâng sàn an toàn cho mọi mức hiện có dưới 4096 — KHÔNG đụng mức đã
    // >= 4096 (có thể admin đã tự chỉnh tay).
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "maxOutputTokens" = 4096 WHERE "maxOutputTokens" < 4096`,
    );
    // "medium"/"high" cần headroom RIÊNG, khác "low" — nếu để chung 1 trần,
    // 2 mức chỉ khác nhau ở targetWords (hướng dẫn TRONG prompt), không có gì
    // đảm bảo model tuân theo tuyệt đối (đã thấy thật: medium target=300 ra
    // có 128 từ, gần bằng low target=150 ra 130 từ — trần rộng hơn tương ứng
    // giúp model "có chỗ" để thực sự viết dài hơn khi cần). Khớp đúng preset
    // "Balanced"/"Detailed" ở LENGTH_PRESETS (frontend/app/admin/(protected)/
    // thinking-levels/page.tsx).
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "maxOutputTokens" = 8192 WHERE "key" = 'medium'`,
    );
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "maxOutputTokens" = 16384 WHERE "key" = 'high'`,
    );

    // Giữ đúng số từ mục tiêu cũ theo từng mức (xem LENGTH_PRESETS cũ ở
    // frontend/app/admin/(protected)/thinking-levels/page.tsx) — không đổi
    // ý đồ độ dài đang có.
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "targetWords" = 150 WHERE "key" = 'low'`,
    );
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "targetWords" = 300 WHERE "key" = 'medium'`,
    );
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "targetWords" = 1200 WHERE "key" = 'high'`,
    );

    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" DROP COLUMN "thinkingBudget"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" DROP COLUMN "promptGuidance"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" ADD "promptGuidance" text`,
    );
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" ADD "thinkingBudget" integer NOT NULL DEFAULT 0`,
    );

    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "thinkingBudget" = "maxOutputTokens" / 2`,
    );
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "maxOutputTokens" = 1024 WHERE "key" = 'low'`,
    );
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "maxOutputTokens" = 2048 WHERE "key" = 'medium'`,
    );
    await queryRunner.query(
      `UPDATE "ThinkingLevels" SET "maxOutputTokens" = 8192, "thinkingBudget" = 4096 WHERE "key" = 'high'`,
    );

    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" DROP COLUMN "targetWords"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ThinkingLevels" DROP COLUMN "styleKey"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."thinkinglevels_stylekey_enum"`,
    );
  }
}
