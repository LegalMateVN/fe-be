import { MigrationInterface, QueryRunner } from 'typeorm';

// The accountant (Role.ACCOUNTANT): signs in on /admin/login, sees only the
// money screens and is the only one who pays out withdrawals and adjusts
// wallets by hand. The platform has exactly one: the partial unique index
// lets a single unlocked, undeleted accountant exist, so replacing the
// person means locking the old account first (npm run accountant:create --
// --replace), which keeps the old account for the records.
//
// The index uses the new value in this same transaction, which ADD VALUE
// doesn't allow, so the enum type is rebuilt instead.
export class AddAccountantRole1700000000067 implements MigrationInterface {
  name = 'AddAccountantRole1700000000067';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await this.rebuildRoleEnum(queryRunner, [
      'user',
      'admin',
      'lawyer',
      'accountant',
    ]);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_Users_one_active_accountant"
        ON "Users" ((true))
        WHERE "role" = 'accountant' AND "isActive" AND "deletedAt" IS NULL
    `);
  }

  // An accountant account falls back to a locked plain user: the rows that
  // point at it (ledger, payouts) stay valid and nobody signs in with it.
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UQ_Users_one_active_accountant"`);
    await queryRunner.query(
      `UPDATE "Users" SET "role" = 'user', "isActive" = false WHERE "role" = 'accountant'`,
    );
    await this.rebuildRoleEnum(queryRunner, ['user', 'admin', 'lawyer']);
  }

  private async rebuildRoleEnum(
    queryRunner: QueryRunner,
    values: string[],
  ): Promise<void> {
    const list = values.map((value) => `'${value}'`).join(', ');
    await queryRunner.query(
      `ALTER TABLE "Users" ALTER COLUMN "role" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."Users_role_enum" RENAME TO "Users_role_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."Users_role_enum" AS ENUM(${list})`,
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
