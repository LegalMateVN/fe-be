import { MigrationInterface, QueryRunner } from 'typeorm';

// Only ChatSessions lives in Postgres — ChatMessages lives in MongoDB
// (see src/modules/chat-messages/schemas/chat-message.schema.ts), so there
// is deliberately no chat_messages table here.
export class CreateChatSessionsTable1700000000003
  implements MigrationInterface
{
  name = 'CreateChatSessionsTable1700000000003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "ChatSessions" ("id" SERIAL NOT NULL, "title" character varying NOT NULL DEFAULT 'Cuộc trò chuyện mới', "isPinned" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "userId" integer, CONSTRAINT "PK_ChatSessions_id" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" ADD CONSTRAINT "FK_ChatSessions_userId" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" DROP CONSTRAINT "FK_ChatSessions_userId"`,
    );
    await queryRunner.query(`DROP TABLE "ChatSessions"`);
  }
}
