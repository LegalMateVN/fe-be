import { MigrationInterface, QueryRunner } from 'typeorm';

// Wallet top-ups through a payment gateway (phase2-data-model.md §3.3). One
// row per attempt; orderCode is what the gateway knows the order by. The
// wallet is credited once, when the order first becomes paid — the ledger's
// idempotency key topup:<id> backs that up.
export class CreateTopupOrders1700000000041 implements MigrationInterface {
  name = 'CreateTopupOrders1700000000041';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."topuporders_provider_enum" AS ENUM('payos', 'momo')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."topuporders_status_enum" AS ENUM('pending', 'paid', 'cancelled', 'expired', 'failed')`,
    );
    await queryRunner.query(`
      CREATE TABLE "TopupOrders" (
        "id" SERIAL PRIMARY KEY,
        "orderCode" bigint NOT NULL UNIQUE,
        "provider" "public"."topuporders_provider_enum" NOT NULL,
        "userId" integer NOT NULL REFERENCES "Users"("id") ON DELETE RESTRICT,
        "amount" bigint NOT NULL CHECK ("amount" > 0),
        "status" "public"."topuporders_status_enum" NOT NULL DEFAULT 'pending',
        "checkoutUrl" character varying,
        "providerTransactionId" character varying,
        "providerPayload" jsonb,
        "expiresAt" TIMESTAMPTZ NOT NULL,
        "paidAt" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_TopupOrders_user_createdAt" ON "TopupOrders" ("userId", "createdAt" DESC)`,
    );
    // The reconcile job's scan.
    await queryRunner.query(
      `CREATE INDEX "IDX_TopupOrders_pending" ON "TopupOrders" ("createdAt") WHERE "status" = 'pending'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "TopupOrders"`);
    await queryRunner.query(`DROP TYPE "public"."topuporders_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."topuporders_provider_enum"`);
  }
}
