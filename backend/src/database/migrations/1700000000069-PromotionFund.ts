import { MigrationInterface, QueryRunner } from 'typeorm';

// accountant-voucher.md § B2, B3: the promotion fund that pays for client
// vouchers, the money put into it, and the voucher campaigns it pays for.
//
// - PROMOTION, a third system wallet next to ESCROW and PLATFORM_REVENUE.
// - Four ledger types: promotion_funding (from outside, like a top-up),
//   promotion_transfer (to/from PLATFORM_REVENUE), voucher_subsidy (fund →
//   ESCROW at hire time) and voucher_subsidy_refund (back to the fund). The
//   type enum is rebuilt like AddAccountDeletionRefund1700000000043, so
//   down() can take the values out again.
// - PromotionFundings: each time money goes into the fund.
// - VoucherCampaigns: what a voucher gives, its budget and quota. The CHECK
//   constraints repeat the hard limits (§ B2 layer 2, § B6) in the database.
const TYPES_BEFORE = [
  'topup',
  'consultation_hold',
  'consultation_refund',
  'consultation_release',
  'platform_fee',
  'earning_settle',
  'withdrawal_hold',
  'withdrawal_refund',
  'withdrawal_payout',
  'account_deletion_refund',
  'adjustment',
];
const TYPES_AFTER = [
  ...TYPES_BEFORE,
  'promotion_funding',
  'promotion_transfer',
  'voucher_subsidy',
  'voucher_subsidy_refund',
];

export class PromotionFund1700000000069 implements MigrationInterface {
  name = 'PromotionFund1700000000069';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await this.rebuildTypeEnum(queryRunner, TYPES_AFTER);
    await queryRunner.query(
      `INSERT INTO "Wallets" ("code") VALUES ('PROMOTION')`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."promotionfundings_source_enum" AS ENUM('payos', 'manual', 'revenue')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."promotionfundings_status_enum" AS ENUM('pending', 'paid', 'cancelled', 'expired', 'failed')`,
    );
    await queryRunner.query(`
      CREATE TABLE "PromotionFundings" (
        "id" SERIAL PRIMARY KEY,
        "source" "public"."promotionfundings_source_enum" NOT NULL,
        "amount" bigint NOT NULL CHECK ("amount" > 0),
        "status" "public"."promotionfundings_status_enum" NOT NULL DEFAULT 'pending',
        "orderCode" bigint,
        "checkoutUrl" varchar(1024),
        "providerPayload" jsonb,
        "expiresAt" timestamptz,
        "bankReference" varchar(255),
        "note" text,
        "createdById" integer NOT NULL REFERENCES "Users"("id") ON DELETE RESTRICT,
        "paidAt" timestamptz,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_PromotionFundings_orderCode" UNIQUE ("orderCode")
      )
    `);

    await queryRunner.query(
      `CREATE TYPE "public"."vouchercampaigns_discounttype_enum" AS ENUM('percent', 'fixed')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."vouchercampaigns_appliesto_enum" AS ENUM('all', 'scheduled', 'instant')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."vouchercampaigns_status_enum" AS ENUM('draft', 'pending_approval', 'active', 'rejected', 'ended')`,
    );
    await queryRunner.query(`
      CREATE TABLE "VoucherCampaigns" (
        "id" SERIAL PRIMARY KEY,
        "name" varchar(120) NOT NULL,
        "description" text,
        "code" varchar(32),
        "discountType" "public"."vouchercampaigns_discounttype_enum" NOT NULL,
        "discountValue" bigint NOT NULL,
        "maxDiscount" bigint,
        "minPrice" bigint NOT NULL DEFAULT 0,
        "capAtPlatformFee" boolean NOT NULL DEFAULT true,
        "appliesTo" "public"."vouchercampaigns_appliesto_enum" NOT NULL DEFAULT 'all',
        "firstBookingOnly" boolean NOT NULL DEFAULT false,
        "quota" integer NOT NULL,
        "budget" bigint NOT NULL,
        "usedCount" integer NOT NULL DEFAULT 0,
        "spentAmount" bigint NOT NULL DEFAULT 0,
        "startsAt" timestamptz NOT NULL,
        "endsAt" timestamptz NOT NULL,
        "status" "public"."vouchercampaigns_status_enum" NOT NULL DEFAULT 'draft',
        "rejectReason" text,
        "createdById" integer NOT NULL REFERENCES "Users"("id") ON DELETE RESTRICT,
        "approvedById" integer REFERENCES "Users"("id") ON DELETE RESTRICT,
        "approvedAt" timestamptz,
        "endedById" integer REFERENCES "Users"("id") ON DELETE RESTRICT,
        "endedAt" timestamptz,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_VoucherCampaigns_code" UNIQUE ("code"),
        CONSTRAINT "CHK_VoucherCampaigns_discount" CHECK (
          "discountValue" > 0
          AND ("discountType" <> 'percent' OR "discountValue" <= 50)
        ),
        CONSTRAINT "CHK_VoucherCampaigns_limits" CHECK (
          "quota" > 0 AND "budget" > 0 AND "minPrice" >= 0
          AND ("maxDiscount" IS NULL OR "maxDiscount" > 0)
        ),
        CONSTRAINT "CHK_VoucherCampaigns_spent" CHECK (
          "usedCount" >= 0 AND "usedCount" <= "quota"
          AND "spentAmount" >= 0 AND "spentAmount" <= "budget"
        ),
        CONSTRAINT "CHK_VoucherCampaigns_period" CHECK ("startsAt" < "endsAt")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_VoucherCampaigns_status" ON "VoucherCampaigns" ("status", "endsAt")`,
    );
  }

  // Refused while the fund holds money or has a ledger history: dropping
  // the wallet would break §6's invariant for good.
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "VoucherCampaigns"`);
    await queryRunner.query(
      `DROP TYPE "public"."vouchercampaigns_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."vouchercampaigns_appliesto_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."vouchercampaigns_discounttype_enum"`,
    );
    await queryRunner.query(`DROP TABLE "PromotionFundings"`);
    await queryRunner.query(
      `DROP TYPE "public"."promotionfundings_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."promotionfundings_source_enum"`,
    );
    await queryRunner.query(`DELETE FROM "Wallets" WHERE "code" = 'PROMOTION'`);
    await this.rebuildTypeEnum(queryRunner, TYPES_BEFORE);
  }

  private async rebuildTypeEnum(
    queryRunner: QueryRunner,
    values: string[],
  ): Promise<void> {
    const list = values.map((value) => `'${value}'`).join(', ');
    await queryRunner.query(
      `ALTER TYPE "public"."wallettransactions_type_enum" RENAME TO "wallettransactions_type_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."wallettransactions_type_enum" AS ENUM(${list})`,
    );
    await queryRunner.query(
      `ALTER TABLE "WalletTransactions" ALTER COLUMN "type" TYPE "public"."wallettransactions_type_enum" USING "type"::text::"public"."wallettransactions_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."wallettransactions_type_enum_old"`,
    );
  }
}
