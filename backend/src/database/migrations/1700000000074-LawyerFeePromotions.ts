import { MigrationInterface, QueryRunner } from 'typeorm';

// accountant-voucher.md § B8 L2: fee programmes an admin runs for chosen
// lawyers ("tháng đất đai: phí 5% cho luật sư lĩnh vực đất đai").
//
// - LawyerFeePromotions: the percent, the period, who it is for (every
//   lawyer, lawyers of some practice areas, or a list), and at most how
//   many consultations each lawyer gets at that fee. endedAt is set when
//   an admin ends it early; nothing is ever deleted.
// - LawyerFeePromotionPracticeAreas: the areas of a practice-area one.
// - LawyerFeePromotionMembers: who is in. A list programme's lawyers are
//   written when it is created; the others' are added by the every-minute
//   job once it runs, so lawyers approved later join too. Only members get
//   the fee. One …SentAt per notice (joined, ending soon, ended early).
// - Consultations.feePromotionId: the programme whose fee a consultation
//   was hired at, for the lawyer's earnings label, the per-lawyer limit and
//   the "Phí đã miễn giảm" report (V4).
export class LawyerFeePromotions1700000000074 implements MigrationInterface {
  name = 'LawyerFeePromotions1700000000074';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "lawyerfeepromotions_audience_enum"
        AS ENUM ('all', 'practice_areas', 'lawyers')
    `);
    await queryRunner.query(`
      CREATE TABLE "LawyerFeePromotions" (
        "id" SERIAL PRIMARY KEY,
        "name" varchar(160) NOT NULL,
        "description" varchar(500),
        "feePercent" numeric(5,2) NOT NULL,
        "startsAt" timestamptz NOT NULL,
        "endsAt" timestamptz NOT NULL,
        "audience" "lawyerfeepromotions_audience_enum" NOT NULL,
        "maxConsultationsPerLawyer" integer,
        "createdById" integer NOT NULL
          REFERENCES "Users" ("id") ON DELETE RESTRICT,
        "endedAt" timestamptz,
        "endedById" integer REFERENCES "Users" ("id") ON DELETE SET NULL,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "CHK_LawyerFeePromotions_fee"
          CHECK ("feePercent" > 0 AND "feePercent" < 100),
        CONSTRAINT "CHK_LawyerFeePromotions_period"
          CHECK ("endsAt" > "startsAt"),
        CONSTRAINT "CHK_LawyerFeePromotions_max"
          CHECK ("maxConsultationsPerLawyer" IS NULL
            OR "maxConsultationsPerLawyer" > 0)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_LawyerFeePromotions_open"
        ON "LawyerFeePromotions" ("endsAt")
        WHERE "endedAt" IS NULL
    `);
    await queryRunner.query(`
      CREATE TABLE "LawyerFeePromotionPracticeAreas" (
        "promotionId" integer NOT NULL
          REFERENCES "LawyerFeePromotions" ("id") ON DELETE CASCADE,
        "practiceAreaId" integer NOT NULL
          REFERENCES "PracticeAreas" ("id") ON DELETE CASCADE,
        PRIMARY KEY ("promotionId", "practiceAreaId")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "LawyerFeePromotionMembers" (
        "promotionId" integer NOT NULL
          REFERENCES "LawyerFeePromotions" ("id") ON DELETE CASCADE,
        "lawyerProfileId" integer NOT NULL
          REFERENCES "LawyerProfiles" ("id") ON DELETE CASCADE,
        "joinedAt" timestamptz NOT NULL DEFAULT now(),
        "joinedSentAt" timestamptz,
        "endingSentAt" timestamptz,
        "endedSentAt" timestamptz,
        PRIMARY KEY ("promotionId", "lawyerProfileId")
      )
    `);
    // The fee looked up at every hire.
    await queryRunner.query(`
      CREATE INDEX "IDX_LawyerFeePromotionMembers_lawyer"
        ON "LawyerFeePromotionMembers" ("lawyerProfileId")
    `);
    await queryRunner.query(`
      ALTER TABLE "Consultations"
        ADD "feePromotionId" integer
          CONSTRAINT "FK_Consultations_feePromotion"
          REFERENCES "LawyerFeePromotions" ("id") ON DELETE SET NULL
    `);
    // A lawyer's consultations at one programme's fee, for its limit.
    await queryRunner.query(`
      CREATE INDEX "IDX_Consultations_feePromotion"
        ON "Consultations" ("feePromotionId", "lawyerProfileId")
        WHERE "feePromotionId" IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_Consultations_feePromotion"`);
    await queryRunner.query(
      `ALTER TABLE "Consultations" DROP COLUMN "feePromotionId"`,
    );
    await queryRunner.query(`DROP TABLE "LawyerFeePromotionMembers"`);
    await queryRunner.query(`DROP TABLE "LawyerFeePromotionPracticeAreas"`);
    await queryRunner.query(`DROP TABLE "LawyerFeePromotions"`);
    await queryRunner.query(`DROP TYPE "lawyerfeepromotions_audience_enum"`);
  }
}
