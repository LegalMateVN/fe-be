import { MigrationInterface, QueryRunner } from 'typeorm';

// Tách totalCompletionTokens (gồm cả token "suy nghĩ" nội bộ của model) ra
// thành 2 cột riêng: totalAnswerTokens (chỉ token câu trả lời hiển thị) và
// totalThinkingTokens (mới) — xem TokenUsage trong chat-message.schema.ts.
// Đổi tên cột (không xoá-tạo lại) để giữ nguyên số liệu đã cộng dồn trước đó.
export class SplitThinkingTokensInChatSessions1700000000011
  implements MigrationInterface
{
  name = 'SplitThinkingTokensInChatSessions1700000000011';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" RENAME COLUMN "totalCompletionTokens" TO "totalAnswerTokens"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" ADD "totalThinkingTokens" integer NOT NULL DEFAULT 0`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" DROP COLUMN "totalThinkingTokens"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" RENAME COLUMN "totalAnswerTokens" TO "totalCompletionTokens"`,
    );
  }
}
