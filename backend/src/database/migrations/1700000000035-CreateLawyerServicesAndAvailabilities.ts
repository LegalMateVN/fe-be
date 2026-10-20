import { MigrationInterface, QueryRunner } from 'typeorm';

// Step 3 of phase2-data-model.md §8: what a lawyer offers (service, channel,
// duration, price) and when they're free to be booked.
//
// LawyerAvailabilities are free time windows, not pre-cut slots: open times
// are computed from the windows minus booked consultations, in steps of
// PlatformSettings.slotStepMinutes, so 30/60/90-minute services all fit.
// Two windows of one lawyer may not overlap (EXCLUDE, needs btree_gist),
// so "is this time inside a window" has one answer.
//
// The duration step and price limits aren't CHECKs here because admins can
// change them in PlatformSettings; the service layer validates them.
export class CreateLawyerServicesAndAvailabilities1700000000035 implements MigrationInterface {
  name = 'CreateLawyerServicesAndAvailabilities1700000000035';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS btree_gist`);

    await queryRunner.query(
      `CREATE TYPE "public"."lawyerservices_channel_enum" AS ENUM('chat', 'call')`,
    );
    await queryRunner.query(`
      CREATE TABLE "LawyerServices" (
        "id" SERIAL PRIMARY KEY,
        "lawyerProfileId" integer NOT NULL REFERENCES "LawyerProfiles"("id") ON DELETE CASCADE,
        "practiceAreaId" integer NOT NULL REFERENCES "PracticeAreas"("id") ON DELETE RESTRICT,
        "name" character varying NOT NULL,
        "description" text,
        "channel" "public"."lawyerservices_channel_enum" NOT NULL,
        "durationMinutes" integer NOT NULL CHECK ("durationMinutes" > 0),
        "price" bigint NOT NULL CHECK ("price" >= 0),
        "allowScheduled" boolean NOT NULL DEFAULT true,
        "allowInstant" boolean NOT NULL DEFAULT false,
        "isActive" boolean NOT NULL DEFAULT true,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "CHK_LawyerServices_bookable" CHECK ("allowScheduled" OR "allowInstant")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_LawyerServices_lawyerProfileId" ON "LawyerServices" ("lawyerProfileId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "LawyerAvailabilities" (
        "id" SERIAL PRIMARY KEY,
        "lawyerProfileId" integer NOT NULL REFERENCES "LawyerProfiles"("id") ON DELETE CASCADE,
        "startAt" TIMESTAMPTZ NOT NULL,
        "endAt" TIMESTAMPTZ NOT NULL,
        "isHidden" boolean NOT NULL DEFAULT false,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "CHK_LawyerAvailabilities_range" CHECK ("endAt" > "startAt"),
        CONSTRAINT "EX_LawyerAvailabilities_no_overlap"
          EXCLUDE USING gist ("lawyerProfileId" WITH =, tstzrange("startAt", "endAt") WITH &&)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_LawyerAvailabilities_lawyer_startAt" ON "LawyerAvailabilities" ("lawyerProfileId", "startAt")`,
    );
  }

  // btree_gist stays installed: Consultations' constraints use it too, and
  // dropping an extension other objects may depend on isn't this
  // migration's call.
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "LawyerAvailabilities"`);
    await queryRunner.query(`DROP TABLE "LawyerServices"`);
    await queryRunner.query(`DROP TYPE "public"."lawyerservices_channel_enum"`);
  }
}
