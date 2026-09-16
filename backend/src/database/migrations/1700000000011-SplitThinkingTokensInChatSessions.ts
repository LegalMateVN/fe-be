import { MigrationInterface, QueryRunner } from 'typeorm';

// Splits totalCompletionTokens (which included the model's internal
// "thinking" tokens too) into 2 separate columns: totalAnswerTokens (only
// the visible answer's tokens) and totalThinkingTokens (new) — see
// TokenUsage in chat-message.schema.ts. Renames the column (instead of
// drop-and-recreate) to preserve the figures already accumulated before.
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
