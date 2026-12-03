import { MigrationInterface, QueryRunner } from 'typeorm';

// keycloak-auth.md, "Một phiên cho mỗi loại thiết bị": like Zalo, signing in
// on another phone ends the app session of the first, and signing in on
// another browser ends the web session of the first; app and web stay side
// by side. One row per Keycloak session ("sid") the web app or the mobile
// app opened. The partial unique index keeps at most one open session per
// account and kind, even when two devices sign in at the same moment.
// PushTokens.sessionId lets the phone whose session was replaced stop
// getting the account's push.
export class UserSessions1700000000066 implements MigrationInterface {
  name = 'UserSessions1700000000066';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "UserSessions" (
        "id" SERIAL PRIMARY KEY,
        "userId" integer NOT NULL REFERENCES "Users"("id") ON DELETE CASCADE,
        "sessionId" varchar(64) NOT NULL UNIQUE,
        "kind" varchar(8) NOT NULL,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "endedAt" timestamptz,
        "endedReason" varchar(16)
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_UserSessions_open" ON "UserSessions" ("userId", "kind") WHERE "endedAt" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "PushTokens" ADD "sessionId" varchar(64)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "PushTokens" DROP COLUMN "sessionId"`);
    await queryRunner.query(`DROP TABLE "UserSessions"`);
  }
}
