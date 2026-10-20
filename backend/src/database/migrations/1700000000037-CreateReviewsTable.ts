import { MigrationInterface, QueryRunner } from 'typeorm';

// Step 7 of phase2-data-model.md §8: one review per completed consultation
// (UNIQUE consultationId). userId and lawyerProfileId are copied from the
// consultation so the public profile can list a lawyer's reviews without a
// join. LawyerProfiles.avgRating / reviewCount stay the denormalized totals
// of the visible (isHidden = false) rows.
export class CreateReviewsTable1700000000037 implements MigrationInterface {
  name = 'CreateReviewsTable1700000000037';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "Reviews" (
        "id" SERIAL PRIMARY KEY,
        "consultationId" integer NOT NULL UNIQUE REFERENCES "Consultations"("id") ON DELETE CASCADE,
        "userId" integer NOT NULL REFERENCES "Users"("id") ON DELETE RESTRICT,
        "lawyerProfileId" integer NOT NULL REFERENCES "LawyerProfiles"("id") ON DELETE RESTRICT,
        "rating" smallint NOT NULL CHECK ("rating" BETWEEN 1 AND 5),
        "comment" text,
        "isAnonymous" boolean NOT NULL DEFAULT false,
        "isHidden" boolean NOT NULL DEFAULT false,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_Reviews_lawyer_visible_createdAt" ON "Reviews" ("lawyerProfileId", "createdAt" DESC) WHERE "isHidden" = false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "Reviews"`);
  }
}
