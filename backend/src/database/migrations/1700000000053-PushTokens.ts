import { MigrationInterface, QueryRunner } from 'typeorm';

// phase2-data-model.md §4, "Push": the app's phones (PushTokens, one row
// per FCM install, gone with the account) and the push outbox on
// Notifications (pushedAt). Notifications written before this are marked
// pushed, so turning push on never replays the past.
export class PushTokens1700000000053 implements MigrationInterface {
  name = 'PushTokens1700000000053';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "PushTokens" (
        "id" SERIAL NOT NULL,
        "userId" integer NOT NULL,
        "token" character varying(4096) NOT NULL,
        "platform" character varying(16) NOT NULL,
        "language" character varying(8) NOT NULL DEFAULT 'vi',
        "lastSeenAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_PushTokens" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_PushTokens_token" UNIQUE ("token"),
        CONSTRAINT "FK_PushTokens_user" FOREIGN KEY ("userId")
          REFERENCES "Users"("id") ON DELETE CASCADE
      )`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_PushTokens_userId" ON "PushTokens" ("userId")`,
    );
    await queryRunner.query(
      `ALTER TABLE "Notifications" ADD "pushedAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(`UPDATE "Notifications" SET "pushedAt" = now()`);
    // The dispatcher only ever looks for the unsent ones.
    await queryRunner.query(
      `CREATE INDEX "IDX_Notifications_unpushed" ON "Notifications" ("id") WHERE "pushedAt" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_Notifications_unpushed"`);
    await queryRunner.query(
      `ALTER TABLE "Notifications" DROP COLUMN "pushedAt"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_PushTokens_userId"`);
    await queryRunner.query(`DROP TABLE "PushTokens"`);
  }
}
