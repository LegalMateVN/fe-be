import { MigrationInterface, QueryRunner } from 'typeorm';

// Forced account deletion (phase2-data-model.md §7): an admin may delete an
// account that still holds money, which writes back what was left as its own
// ledger type — the admin then transfers it by hand, like a withdrawal
// payout. The enum is rebuilt rather than extended with ALTER TYPE ... ADD
// VALUE, which Postgres won't let a later statement in the same transaction
// use (the convention for every enum change in this project).
export class AddAccountDeletionRefund1700000000043 implements MigrationInterface {
  name = 'AddAccountDeletionRefund1700000000043';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."wallettransactions_type_enum" RENAME TO "wallettransactions_type_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."wallettransactions_type_enum" AS ENUM('topup', 'consultation_hold', 'consultation_refund', 'consultation_release', 'platform_fee', 'earning_settle', 'withdrawal_hold', 'withdrawal_refund', 'withdrawal_payout', 'account_deletion_refund', 'adjustment')`,
    );
    await queryRunner.query(
      `ALTER TABLE "WalletTransactions" ALTER COLUMN "type" TYPE "public"."wallettransactions_type_enum" USING "type"::text::"public"."wallettransactions_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."wallettransactions_type_enum_old"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Refuse to go back while rows would lose their meaning.
    const rows = (await queryRunner.query(
      `SELECT COUNT(*) AS count FROM "WalletTransactions" WHERE "type" = 'account_deletion_refund'`,
    )) as { count: string }[];
    const count = Number(rows[0]?.count ?? 0);
    if (count > 0) {
      throw new Error(
        `Cannot revert: ${count} wallet transaction(s) are account_deletion_refund`,
      );
    }
    await queryRunner.query(
      `ALTER TYPE "public"."wallettransactions_type_enum" RENAME TO "wallettransactions_type_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."wallettransactions_type_enum" AS ENUM('topup', 'consultation_hold', 'consultation_refund', 'consultation_release', 'platform_fee', 'earning_settle', 'withdrawal_hold', 'withdrawal_refund', 'withdrawal_payout', 'adjustment')`,
    );
    await queryRunner.query(
      `ALTER TABLE "WalletTransactions" ALTER COLUMN "type" TYPE "public"."wallettransactions_type_enum" USING "type"::text::"public"."wallettransactions_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."wallettransactions_type_enum_old"`,
    );
  }
}
