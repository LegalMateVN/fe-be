import { MigrationInterface, QueryRunner } from 'typeorm';

// Vouchers in clients' hands (accountant-voucher.md § B3, B4 step 3, V2):
// one row per client per campaign, from typing in the campaign's code or
// from the admin handing it out. V3 fills consultationId / usedAt when one
// is spent on a consultation and clears them when that consultation is
// refunded.
//
// Both foreign keys cascade: campaigns are never deleted by the app and
// accounts are anonymised, not deleted (account-purge), so only test
// clean-up ever removes the parents.
export class UserVouchers1700000000072 implements MigrationInterface {
  name = 'UserVouchers1700000000072';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."uservouchers_status_enum" AS ENUM('available', 'used', 'expired')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."uservouchers_source_enum" AS ENUM('code', 'granted')`,
    );
    await queryRunner.query(`
      CREATE TABLE "UserVouchers" (
        "id" SERIAL NOT NULL,
        "campaignId" integer NOT NULL,
        "userId" integer NOT NULL,
        "status" "public"."uservouchers_status_enum" NOT NULL DEFAULT 'available',
        "source" "public"."uservouchers_source_enum" NOT NULL,
        "consultationId" integer,
        "usedAt" TIMESTAMP WITH TIME ZONE,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_UserVouchers" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_UserVouchers_campaign_user" UNIQUE ("campaignId", "userId"),
        CONSTRAINT "CHK_UserVouchers_used" CHECK (
          ("status" = 'used') = ("consultationId" IS NOT NULL AND "usedAt" IS NOT NULL)
        ),
        CONSTRAINT "FK_UserVouchers_campaign" FOREIGN KEY ("campaignId")
          REFERENCES "VoucherCampaigns"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_UserVouchers_user" FOREIGN KEY ("userId")
          REFERENCES "Users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_UserVouchers_consultation" FOREIGN KEY ("consultationId")
          REFERENCES "Consultations"("id") ON DELETE RESTRICT
      )
    `);
    // The client's voucher wallet, newest first within a tab.
    await queryRunner.query(
      `CREATE INDEX "IDX_UserVouchers_user" ON "UserVouchers" ("userId", "status", "createdAt")`,
    );
    // The expiry cron: unused vouchers of campaigns that are over.
    await queryRunner.query(
      `CREATE INDEX "IDX_UserVouchers_available" ON "UserVouchers" ("campaignId") WHERE "status" = 'available'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "UserVouchers"`);
    await queryRunner.query(`DROP TYPE "public"."uservouchers_source_enum"`);
    await queryRunner.query(`DROP TYPE "public"."uservouchers_status_enum"`);
  }
}
