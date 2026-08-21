import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTokenUsageToChatSessions1700000000006
  implements MigrationInterface
{
  name = 'AddTokenUsageToChatSessions1700000000006';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" ADD "totalPromptTokens" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" ADD "totalCompletionTokens" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" ADD "totalTokens" integer NOT NULL DEFAULT 0`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" DROP COLUMN "totalTokens"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" DROP COLUMN "totalCompletionTokens"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" DROP COLUMN "totalPromptTokens"`,
    );
  }
}
