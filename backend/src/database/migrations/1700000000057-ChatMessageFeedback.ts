import { MigrationInterface, QueryRunner } from 'typeorm';

// 👍/👎 on AI answers (ai-upgrade-plan.md Phần 4, G). Additive only: a new
// table, removed with its chat session or user.
export class ChatMessageFeedback1700000000057 implements MigrationInterface {
  name = 'ChatMessageFeedback1700000000057';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."ChatMessageFeedback_rating_enum" AS ENUM('up', 'down')`,
    );
    await queryRunner.query(
      `CREATE TABLE "ChatMessageFeedback" ("id" SERIAL NOT NULL, "messageId" character varying(24) NOT NULL, "sessionId" integer NOT NULL, "userId" integer NOT NULL, "rating" "public"."ChatMessageFeedback_rating_enum" NOT NULL, "reasonCode" character varying(32), "reason" text, "requestId" character varying(64), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_ChatMessageFeedback_id" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_ChatMessageFeedback_message_user" ON "ChatMessageFeedback" ("messageId", "userId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ChatMessageFeedback_rating_updated" ON "ChatMessageFeedback" ("rating", "updatedAt")`,
    );
    await queryRunner.query(
      `ALTER TABLE "ChatMessageFeedback" ADD CONSTRAINT "FK_ChatMessageFeedback_session" FOREIGN KEY ("sessionId") REFERENCES "ChatSessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ChatMessageFeedback" ADD CONSTRAINT "FK_ChatMessageFeedback_user" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "ChatMessageFeedback"`);
    await queryRunner.query(
      `DROP TYPE "public"."ChatMessageFeedback_rating_enum"`,
    );
  }
}
