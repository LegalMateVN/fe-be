import { MigrationInterface, QueryRunner } from 'typeorm';

// keycloak-auth.md, "Đăng nhập bằng Google": an account made through Google
// has no password to re-type before deleting itself, so it confirms with a
// 6-digit code mailed to its (Google-verified) address instead, like a
// withdrawal (migration 051). Only the hash is kept.
export class AccountDeletionCodes1700000000063 implements MigrationInterface {
  name = 'AccountDeletionCodes1700000000063';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "AccountDeletionCodes" (
        "id" SERIAL PRIMARY KEY,
        "userId" integer NOT NULL REFERENCES "Users"("id") ON DELETE CASCADE,
        "codeHash" varchar(64) NOT NULL,
        "attempts" integer NOT NULL DEFAULT 0,
        "expiresAt" timestamptz NOT NULL,
        "usedAt" timestamptz,
        "createdAt" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_AccountDeletionCodes_owner" ON "AccountDeletionCodes" ("userId", "createdAt")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "AccountDeletionCodes"`);
  }
}
