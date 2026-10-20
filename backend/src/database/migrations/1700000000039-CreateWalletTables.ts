import { MigrationInterface, QueryRunner } from 'typeorm';

// The wallet ledger (phase2-data-model.md §3.3, §6). Every user has at most
// one wallet (created on its first money movement); the two system wallets
// hold money in transit (ESCROW) and the platform's fees (PLATFORM_REVENUE).
// Balances are VND integers and can never go negative (CHECK). Every movement
// writes ledger rows with the bucket balance before/after, and one transfer =
// one debit row + one credit row sharing idempotencyKey — the unique
// (idempotencyKey, direction) makes replaying a transfer impossible.
export class CreateWalletTables1700000000039 implements MigrationInterface {
  name = 'CreateWalletTables1700000000039';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "Wallets" (
        "id" SERIAL PRIMARY KEY,
        "userId" integer UNIQUE REFERENCES "Users"("id") ON DELETE RESTRICT,
        "code" character varying UNIQUE,
        "balance" bigint NOT NULL DEFAULT 0,
        "pendingBalance" bigint NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "CHK_Wallets_owner" CHECK (("userId" IS NULL) <> ("code" IS NULL)),
        CONSTRAINT "CHK_Wallets_balance" CHECK ("balance" >= 0 AND "pendingBalance" >= 0)
      )
    `);
    await queryRunner.query(
      `INSERT INTO "Wallets" ("code") VALUES ('ESCROW'), ('PLATFORM_REVENUE')`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."wallettransactions_direction_enum" AS ENUM('debit', 'credit')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."wallettransactions_bucket_enum" AS ENUM('available', 'pending')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."wallettransactions_type_enum" AS ENUM('topup', 'consultation_hold', 'consultation_refund', 'consultation_release', 'platform_fee', 'earning_settle', 'withdrawal_hold', 'withdrawal_refund', 'withdrawal_payout', 'adjustment')`,
    );
    await queryRunner.query(`
      CREATE TABLE "WalletTransactions" (
        "id" SERIAL PRIMARY KEY,
        "groupId" uuid NOT NULL,
        "walletId" integer NOT NULL REFERENCES "Wallets"("id") ON DELETE RESTRICT,
        "direction" "public"."wallettransactions_direction_enum" NOT NULL,
        "bucket" "public"."wallettransactions_bucket_enum" NOT NULL,
        "type" "public"."wallettransactions_type_enum" NOT NULL,
        "amount" bigint NOT NULL CHECK ("amount" > 0),
        "balanceBefore" bigint NOT NULL,
        "balanceAfter" bigint NOT NULL,
        "refType" character varying,
        "refId" integer,
        "idempotencyKey" character varying NOT NULL,
        "note" text,
        "createdById" integer REFERENCES "Users"("id") ON DELETE SET NULL,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_WalletTransactions_idempotency" UNIQUE ("idempotencyKey", "direction")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_WalletTransactions_wallet_createdAt" ON "WalletTransactions" ("walletId", "createdAt" DESC, "id" DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_WalletTransactions_ref" ON "WalletTransactions" ("refType", "refId")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "WalletTransactions"`);
    await queryRunner.query(
      `DROP TYPE "public"."wallettransactions_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."wallettransactions_bucket_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."wallettransactions_direction_enum"`,
    );
    await queryRunner.query(`DROP TABLE "Wallets"`);
  }
}
