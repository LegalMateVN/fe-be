import { MigrationInterface, QueryRunner } from 'typeorm';

// accountant-voucher.md § B8 L1: a lower platform fee for a new lawyer's
// first days.
//
// - PlatformSettings: the promotional percent and how long it lasts
//   (0 hours = no promotion for lawyers approved from then on).
// - LawyerProfiles: the percent and the end time, fixed when the profile is
//   approved, so a later settings change never takes back what the lawyer
//   was told. One …SentAt per notice (welcome, 24 hours left, ended) keeps
//   the every-minute job from sending one twice. Lawyers approved before
//   this ran keep null: no promotion.
// - Consultations.standardFeePercent: the standard fee when the client
//   hired, next to the platformFeePercent actually charged, for the
//   "Phí đã miễn giảm" report (§ B8). Existing rows were all charged the
//   standard fee.
export class NewLawyerFee1700000000071 implements MigrationInterface {
  name = 'NewLawyerFee1700000000071';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "PlatformSettings"
        ADD "newLawyerFeePercent" numeric(5,2) NOT NULL DEFAULT 7
          CONSTRAINT "CHK_PlatformSettings_newLawyerFeePercent"
          CHECK ("newLawyerFeePercent" >= 0 AND "newLawyerFeePercent" <= 100),
        ADD "newLawyerPromoHours" integer NOT NULL DEFAULT 72
          CONSTRAINT "CHK_PlatformSettings_newLawyerPromoHours"
          CHECK ("newLawyerPromoHours" >= 0)
    `);
    await queryRunner.query(`
      ALTER TABLE "LawyerProfiles"
        ADD "newLawyerFeePercent" numeric(5,2),
        ADD "newLawyerFeeEndsAt" timestamptz,
        ADD "newLawyerFeeStartedSentAt" timestamptz,
        ADD "newLawyerFeeEndingSentAt" timestamptz,
        ADD "newLawyerFeeEndedSentAt" timestamptz,
        ADD CONSTRAINT "CHK_LawyerProfiles_newLawyerFee"
          CHECK (("newLawyerFeePercent" IS NULL) = ("newLawyerFeeEndsAt" IS NULL))
    `);
    // The every-minute job only ever looks at promotions whose last notice
    // has not gone out.
    await queryRunner.query(`
      CREATE INDEX "IDX_LawyerProfiles_newLawyerFee_due"
        ON "LawyerProfiles" ("newLawyerFeeEndsAt")
        WHERE "newLawyerFeeEndsAt" IS NOT NULL
          AND "newLawyerFeeEndedSentAt" IS NULL
    `);
    await queryRunner.query(
      `ALTER TABLE "Consultations" ADD "standardFeePercent" numeric(5,2)`,
    );
    await queryRunner.query(
      `UPDATE "Consultations" SET "standardFeePercent" = "platformFeePercent"`,
    );
    await queryRunner.query(
      `ALTER TABLE "Consultations" ALTER "standardFeePercent" SET NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "Consultations" DROP COLUMN "standardFeePercent"`,
    );
    await queryRunner.query(`DROP INDEX "IDX_LawyerProfiles_newLawyerFee_due"`);
    await queryRunner.query(`
      ALTER TABLE "LawyerProfiles"
        DROP CONSTRAINT "CHK_LawyerProfiles_newLawyerFee",
        DROP COLUMN "newLawyerFeeEndedSentAt",
        DROP COLUMN "newLawyerFeeEndingSentAt",
        DROP COLUMN "newLawyerFeeStartedSentAt",
        DROP COLUMN "newLawyerFeeEndsAt",
        DROP COLUMN "newLawyerFeePercent"
    `);
    await queryRunner.query(`
      ALTER TABLE "PlatformSettings"
        DROP COLUMN "newLawyerPromoHours",
        DROP COLUMN "newLawyerFeePercent"
    `);
  }
}
