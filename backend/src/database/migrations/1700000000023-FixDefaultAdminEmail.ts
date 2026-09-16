import { MigrationInterface, QueryRunner } from 'typeorm';

// Changes the default admin account's email (seeded in
// SeedDefaultAdminUser1700000000017) from "admin" to "admin@gmail.com" —
// "admin" isn't a valid email format, so it's immediately blocked by the
// FE's format validation (the login page), leaving the pre-seeded admin
// account unable to log in through the real UI, only reachable by calling
// the API directly (discovered on the first deploy to a real server).
// Doesn't change the password — still "admin", to be changed right after
// the first login in production as noted in migration 017's comment.
//
// The NOT EXISTS condition avoids violating the unique constraint if
// someone already registered exactly the email "admin@gmail.com" before
// this migration runs — in that case, skip it, don't change anything
// (preserving migration 017's same "don't touch a real admin who already
// registered" spirit).
export class FixDefaultAdminEmail1700000000023 implements MigrationInterface {
  name = 'FixDefaultAdminEmail1700000000023';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "Users" SET "email" = 'admin@gmail.com'
      WHERE "email" = 'admin'
        AND NOT EXISTS (SELECT 1 FROM "Users" WHERE "email" = 'admin@gmail.com')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "Users" SET "email" = 'admin' WHERE "email" = 'admin@gmail.com'
    `);
  }
}
