import { MigrationInterface, QueryRunner } from 'typeorm';

// AI conversation memory (ai repo, ai-upgrade-plan.md Phần 2): each chat
// session keeps a rolling summary of its older turns, plus the Mongo _id
// of the last message folded into it. Existing sessions start without a
// summary; the first answer after this migration catches them up.
export class ChatSessionHistorySummary1700000000054 implements MigrationInterface {
  name = 'ChatSessionHistorySummary1700000000054';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" ADD "historySummary" text`,
    );
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" ADD "summarizedUpToMessageId" character varying(24)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" DROP COLUMN "summarizedUpToMessageId"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" DROP COLUMN "historySummary"`,
    );
  }
}
