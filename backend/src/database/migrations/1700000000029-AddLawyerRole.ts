import { MigrationInterface, QueryRunner } from 'typeorm';

// Phase 2: a lawyer is a regular Users row with role = 'lawyer' plus a
// LawyerProfiles row (see CreateLawyerTables1700000000031), so login, JWT,
// avatar and password reset are all reused as-is.
//
// ADD VALUE is allowed inside the migration transaction on Postgres 12+, but
// the new value can't be USED until that transaction commits — none of the
// migrations that run alongside this one insert a 'lawyer' row.
export class AddLawyerRole1700000000029 implements MigrationInterface {
  name = 'AddLawyerRole1700000000029';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."Users_role_enum" ADD VALUE IF NOT EXISTS 'lawyer'`,
    );
  }

  // Postgres can't drop a single value from an enum type — rebuild the type
  // without it. Lawyer accounts fall back to plain users.
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "Users" SET "role" = 'user' WHERE "role" = 'lawyer'`,
    );
    await queryRunner.query(
      `ALTER TABLE "Users" ALTER COLUMN "role" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."Users_role_enum" RENAME TO "Users_role_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."Users_role_enum" AS ENUM('user', 'admin')`,
    );
    await queryRunner.query(
      `ALTER TABLE "Users" ALTER COLUMN "role" TYPE "public"."Users_role_enum" USING "role"::text::"public"."Users_role_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "Users" ALTER COLUMN "role" SET DEFAULT 'user'`,
    );
    await queryRunner.query(`DROP TYPE "public"."Users_role_enum_old"`);
  }
}
