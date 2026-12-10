import { MigrationInterface, QueryRunner } from 'typeorm';

// accountant-voucher.md § A4: the accountant pays withdrawals out several at
// a time. A batch groups them for the statement the admin signs, and every
// request records how its latest payout attempt went out (PayOS or by
// hand), so the PayOS reconcile pass leaves the hand-paid ones alone.
//
// Only new enum types, so nothing here needs the rebuild migration 067 did.
export class PayoutBatches1700000000068 implements MigrationInterface {
  name = 'PayoutBatches1700000000068';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."payoutbatches_method_enum" AS ENUM('payos', 'manual')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."payoutbatches_status_enum" AS ENUM('open', 'confirmed', 'cancelled')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."withdrawalrequests_payoutmethod_enum" AS ENUM('payos', 'manual')`,
    );
    await queryRunner.query(`
      CREATE TABLE "PayoutBatches" (
        "id" SERIAL PRIMARY KEY,
        "code" varchar(32) NOT NULL,
        "method" "public"."payoutbatches_method_enum" NOT NULL,
        "status" "public"."payoutbatches_status_enum" NOT NULL DEFAULT 'open',
        "itemCount" integer NOT NULL DEFAULT 0 CHECK ("itemCount" >= 0),
        "totalAmount" bigint NOT NULL DEFAULT 0 CHECK ("totalAmount" >= 0),
        "bankReference" varchar(255),
        "createdById" integer NOT NULL REFERENCES "Users"("id") ON DELETE RESTRICT,
        "confirmedById" integer REFERENCES "Users"("id") ON DELETE RESTRICT,
        "confirmedAt" timestamptz,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_PayoutBatches_code" UNIQUE ("code")
      )
    `);
    await queryRunner.query(`
      ALTER TABLE "WithdrawalRequests"
        ADD "payoutMethod" "public"."withdrawalrequests_payoutmethod_enum",
        ADD "payoutBatchId" integer REFERENCES "PayoutBatches"("id") ON DELETE RESTRICT
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_WithdrawalRequests_payoutBatchId" ON "WithdrawalRequests" ("payoutBatchId")`,
    );

    // The requests that already went somewhere. One sent to PayOS got an
    // idempotency key; one marked paid without PayOS reporting SUCCEEDED was
    // transferred by hand (possibly after a PayOS attempt failed).
    await queryRunner.query(`
      UPDATE "WithdrawalRequests" SET "payoutMethod" = 'payos'
      WHERE "payoutIdempotencyKey" IS NOT NULL
    `);
    await queryRunner.query(`
      UPDATE "WithdrawalRequests" SET "payoutMethod" = 'manual'
      WHERE "status" = 'paid' AND COALESCE("payoutState", '') <> 'SUCCEEDED'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "IDX_WithdrawalRequests_payoutBatchId"`,
    );
    await queryRunner.query(`
      ALTER TABLE "WithdrawalRequests"
        DROP COLUMN "payoutBatchId",
        DROP COLUMN "payoutMethod"
    `);
    await queryRunner.query(`DROP TABLE "PayoutBatches"`);
    await queryRunner.query(
      `DROP TYPE "public"."withdrawalrequests_payoutmethod_enum"`,
    );
    await queryRunner.query(`DROP TYPE "public"."payoutbatches_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."payoutbatches_method_enum"`);
  }
}
