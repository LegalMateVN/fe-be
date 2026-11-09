import { MigrationInterface, QueryRunner } from 'typeorm';

// phase2-data-model.md §3.3, "Xác nhận rút tiền bằng email": a withdrawal
// needs a 6-digit code mailed to the account's (Keycloak-verified) address.
// A code is bound to the bank account and amount it was asked for, so it
// can't approve a different payout. Only the hash is kept.
export class WithdrawalCodes1700000000051 implements MigrationInterface {
  name = 'WithdrawalCodes1700000000051';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "WithdrawalCodes" (
        "id" SERIAL PRIMARY KEY,
        "userId" integer NOT NULL REFERENCES "Users"("id") ON DELETE CASCADE,
        "bankAccountId" integer NOT NULL REFERENCES "BankAccounts"("id") ON DELETE CASCADE,
        "amount" bigint NOT NULL CHECK ("amount" > 0),
        "codeHash" varchar(64) NOT NULL,
        "attempts" integer NOT NULL DEFAULT 0,
        "expiresAt" timestamptz NOT NULL,
        "usedAt" timestamptz,
        "createdAt" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_WithdrawalCodes_owner" ON "WithdrawalCodes" ("userId", "createdAt")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "WithdrawalCodes"`);
  }
}
