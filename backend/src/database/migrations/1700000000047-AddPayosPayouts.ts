import { MigrationInterface, QueryRunner } from 'typeorm';

// Step 5.10 of phase2-data-model.md §3.3: paying a withdrawal out through
// PayOS instead of the admin transferring it by hand.
//
// `processing` sits between `pending` and `paid` — the order sent, the
// answer not known yet. The enum is rebuilt rather than extended with
// ALTER TYPE … ADD VALUE (the convention for every enum change here), which
// also puts the new value in the right place: the admin queue sorts by this
// column, so waiting rows have to stay first.
export class AddPayosPayouts1700000000047 implements MigrationInterface {
  name = 'AddPayosPayouts1700000000047';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."withdrawalrequests_status_enum" RENAME TO "withdrawalrequests_status_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."withdrawalrequests_status_enum" AS ENUM('pending', 'processing', 'paid', 'rejected', 'cancelled')`,
    );
    await queryRunner.query(
      `ALTER TABLE "WithdrawalRequests" ALTER COLUMN "status" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "WithdrawalRequests" ALTER COLUMN "status" TYPE "public"."withdrawalrequests_status_enum" USING "status"::text::"public"."withdrawalrequests_status_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "WithdrawalRequests" ALTER COLUMN "status" SET DEFAULT 'pending'`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."withdrawalrequests_status_enum_old"`,
    );

    await queryRunner.query(`
      ALTER TABLE "WithdrawalRequests"
        ADD "payoutId" character varying(64),
        ADD "payoutIdempotencyKey" uuid,
        ADD "payoutState" character varying(32),
        ADD "payoutError" text,
        ADD "payoutSentAt" TIMESTAMPTZ
    `);
    // The reconcile cron reads exactly the rows that are still out at the
    // gateway, and there are never many.
    await queryRunner.query(`
      CREATE INDEX "IDX_WithdrawalRequests_processing"
        ON "WithdrawalRequests" ("payoutSentAt")
        WHERE "status" = 'processing'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Refuse to go back while a payout is still out at PayOS: dropping the
    // status would lose track of money that may yet arrive.
    const rows = (await queryRunner.query(
      `SELECT COUNT(*) AS count FROM "WithdrawalRequests" WHERE "status" = 'processing'`,
    )) as { count: string }[];
    const count = Number(rows[0]?.count ?? 0);
    if (count > 0) {
      throw new Error(`Cannot revert: ${count} withdrawal(s) are processing`);
    }
    await queryRunner.query(
      `DROP INDEX "public"."IDX_WithdrawalRequests_processing"`,
    );
    await queryRunner.query(`
      ALTER TABLE "WithdrawalRequests"
        DROP COLUMN "payoutId",
        DROP COLUMN "payoutIdempotencyKey",
        DROP COLUMN "payoutState",
        DROP COLUMN "payoutError",
        DROP COLUMN "payoutSentAt"
    `);
    await queryRunner.query(
      `ALTER TYPE "public"."withdrawalrequests_status_enum" RENAME TO "withdrawalrequests_status_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."withdrawalrequests_status_enum" AS ENUM('pending', 'paid', 'rejected', 'cancelled')`,
    );
    await queryRunner.query(
      `ALTER TABLE "WithdrawalRequests" ALTER COLUMN "status" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "WithdrawalRequests" ALTER COLUMN "status" TYPE "public"."withdrawalrequests_status_enum" USING "status"::text::"public"."withdrawalrequests_status_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "WithdrawalRequests" ALTER COLUMN "status" SET DEFAULT 'pending'`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."withdrawalrequests_status_enum_old"`,
    );
  }
}
