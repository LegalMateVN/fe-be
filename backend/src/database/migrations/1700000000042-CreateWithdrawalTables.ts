import { MigrationInterface, QueryRunner } from 'typeorm';

// Withdrawals (phase2-data-model.md §3.3, §6). A user keeps bank accounts
// and asks to be paid out; the money leaves their balance into ESCROW the
// moment the request is made, and an admin either marks it paid (the
// transfer happened outside the system) or rejects it, which refunds it.
// BankAccounts are soft-deleted because a request keeps pointing at the one
// it was made for, while bankSnapshot holds what was actually sent to the
// admin — editing or removing the account later never rewrites history. The
// pointer is ON DELETE SET NULL (not RESTRICT like the other money tables)
// for one case only: bank details are personal data, so AccountPurgeService
// deletes them outright when an account is anonymized, and the request —
// a financial record that must be kept — survives on its snapshot.
export class CreateWithdrawalTables1700000000042 implements MigrationInterface {
  name = 'CreateWithdrawalTables1700000000042';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "BankAccounts" (
        "id" SERIAL PRIMARY KEY,
        "userId" integer NOT NULL REFERENCES "Users"("id") ON DELETE RESTRICT,
        "bankCode" character varying(20) NOT NULL,
        "bankName" character varying(255) NOT NULL,
        "accountNumber" character varying(32) NOT NULL,
        "accountHolderName" character varying(255) NOT NULL,
        "isDefault" boolean NOT NULL DEFAULT false,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMPTZ
      )
    `);
    // The same account twice would make the payout list ambiguous for the
    // admin; a removed one may be added again.
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_BankAccounts_owner_account"
        ON "BankAccounts" ("userId", "bankCode", "accountNumber")
        WHERE "deletedAt" IS NULL
    `);
    // At most one default per owner, enforced by the database so two
    // concurrent "set as default" calls can't both win.
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_BankAccounts_one_default"
        ON "BankAccounts" ("userId")
        WHERE "isDefault" AND "deletedAt" IS NULL
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_BankAccounts_owner" ON "BankAccounts" ("userId") WHERE "deletedAt" IS NULL`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."withdrawalrequests_status_enum" AS ENUM('pending', 'paid', 'rejected', 'cancelled')`,
    );
    await queryRunner.query(`
      CREATE TABLE "WithdrawalRequests" (
        "id" SERIAL PRIMARY KEY,
        "userId" integer NOT NULL REFERENCES "Users"("id") ON DELETE RESTRICT,
        "bankAccountId" integer REFERENCES "BankAccounts"("id") ON DELETE SET NULL,
        "amount" bigint NOT NULL CHECK ("amount" > 0),
        "feeAmount" bigint NOT NULL DEFAULT 0 CHECK ("feeAmount" >= 0),
        "bankSnapshot" jsonb NOT NULL,
        "status" "public"."withdrawalrequests_status_enum" NOT NULL DEFAULT 'pending',
        "payoutReference" character varying(255),
        "adminNote" text,
        "processedById" integer REFERENCES "Users"("id") ON DELETE SET NULL,
        "processedAt" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    // The admin queue: oldest pending first.
    await queryRunner.query(
      `CREATE INDEX "IDX_WithdrawalRequests_queue" ON "WithdrawalRequests" ("status", "createdAt")`,
    );
    // The owner's history, and the daily-limit sum.
    await queryRunner.query(
      `CREATE INDEX "IDX_WithdrawalRequests_owner" ON "WithdrawalRequests" ("userId", "createdAt" DESC)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "WithdrawalRequests"`);
    await queryRunner.query(
      `DROP TYPE "public"."withdrawalrequests_status_enum"`,
    );
    await queryRunner.query(`DROP TABLE "BankAccounts"`);
  }
}
