import { MigrationInterface, QueryRunner } from 'typeorm';

// Hiring with a voucher (accountant-voucher.md § B3–B5, V3).
//
// Consultations: the voucher spent on it and what it took off, copied at
// hire time like the price. What the client paid is price − discountAmount
// (the PROMOTION fund paid the rest into ESCROW), so it isn't stored twice.
// The link stays after a refund gives the voucher back, as a record; it is
// cleared only if test clean-up deletes the voucher.
//
// Invoices: the discount line (chiết khấu thương mại), before VAT, and the
// voucher's name as printed. amountBeforeTax stays the amount after the
// discount, the one VAT is worked out on.
export class VoucherCheckout1700000000073 implements MigrationInterface {
  name = 'VoucherCheckout1700000000073';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "Consultations"
        ADD "userVoucherId" integer,
        ADD "discountAmount" bigint NOT NULL DEFAULT 0,
        ADD CONSTRAINT "FK_Consultations_userVoucher" FOREIGN KEY ("userVoucherId")
          REFERENCES "UserVouchers"("id") ON DELETE SET NULL,
        -- Never a free consultation, never more off than the law allows
        -- (half the price, § B6).
        ADD CONSTRAINT "CHK_Consultations_discount" CHECK (
          "discountAmount" >= 0 AND "discountAmount" * 2 <= "price"
        )
    `);
    // Who used which voucher (V4's reports).
    await queryRunner.query(
      `CREATE INDEX "IDX_Consultations_userVoucher" ON "Consultations" ("userVoucherId") WHERE "userVoucherId" IS NOT NULL`,
    );
    await queryRunner.query(`
      ALTER TABLE "Invoices"
        ADD "discountAmount" bigint NOT NULL DEFAULT 0,
        ADD "discountLabel" varchar(160),
        ADD CONSTRAINT "CHK_Invoices_discount" CHECK ("discountAmount" >= 0)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "Invoices"
        DROP CONSTRAINT "CHK_Invoices_discount",
        DROP COLUMN "discountLabel",
        DROP COLUMN "discountAmount"
    `);
    await queryRunner.query(`DROP INDEX "IDX_Consultations_userVoucher"`);
    await queryRunner.query(`
      ALTER TABLE "Consultations"
        DROP CONSTRAINT "CHK_Consultations_discount",
        DROP CONSTRAINT "FK_Consultations_userVoucher",
        DROP COLUMN "discountAmount",
        DROP COLUMN "userVoucherId"
    `);
  }
}
