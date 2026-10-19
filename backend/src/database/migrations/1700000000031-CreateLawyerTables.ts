import { MigrationInterface, QueryRunner } from 'typeorm';

// Lawyer profile + verification (phase2-data-model.md §3.1, §5).
//
// Two DB-level guards instead of code-only checks, since two concurrent
// requests can both pass an in-code check:
// - a license number can belong to only one profile;
// - a profile can have at most one pending verification request.
export class CreateLawyerTables1700000000031 implements MigrationInterface {
  name = 'CreateLawyerTables1700000000031';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."lawyerprofiles_verificationstatus_enum" AS ENUM('draft', 'pending', 'approved', 'rejected')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."lawyerprofiles_availabilitystatus_enum" AS ENUM('offline', 'online', 'available_now', 'busy')`,
    );
    await queryRunner.query(`
      CREATE TABLE "LawyerProfiles" (
        "id" SERIAL PRIMARY KEY,
        "userId" integer NOT NULL UNIQUE REFERENCES "Users"("id") ON DELETE CASCADE,
        "slug" uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
        "bio" text,
        "yearsOfExperience" integer,
        "licenseNumber" character varying,
        "barAssociation" character varying,
        "lawFirm" character varying,
        "province" character varying,
        "verificationStatus" "public"."lawyerprofiles_verificationstatus_enum" NOT NULL DEFAULT 'draft',
        "rejectionReason" text,
        "submittedAt" TIMESTAMPTZ,
        "approvedAt" TIMESTAMPTZ,
        "availabilityStatus" "public"."lawyerprofiles_availabilitystatus_enum" NOT NULL DEFAULT 'offline',
        "lastSeenAt" TIMESTAMPTZ,
        "isAcceptingRequests" boolean NOT NULL DEFAULT true,
        "avgRating" numeric(3,2) NOT NULL DEFAULT 0,
        "reviewCount" integer NOT NULL DEFAULT 0,
        "completedCount" integer NOT NULL DEFAULT 0,
        "cancelCount" integer NOT NULL DEFAULT 0,
        "noShowCount" integer NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_LawyerProfiles_verificationStatus" ON "LawyerProfiles" ("verificationStatus")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_LawyerProfiles_licenseNumber" ON "LawyerProfiles" ("licenseNumber") WHERE "licenseNumber" IS NOT NULL`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."lawyerexperiences_type_enum" AS ENUM('education', 'work')`,
    );
    await queryRunner.query(`
      CREATE TABLE "LawyerExperiences" (
        "id" SERIAL PRIMARY KEY,
        "lawyerProfileId" integer NOT NULL REFERENCES "LawyerProfiles"("id") ON DELETE CASCADE,
        "type" "public"."lawyerexperiences_type_enum" NOT NULL,
        "title" character varying NOT NULL,
        "organization" character varying NOT NULL,
        "fromDate" date,
        "toDate" date,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_LawyerExperiences_lawyerProfileId" ON "LawyerExperiences" ("lawyerProfileId")`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."lawyerdocuments_type_enum" AS ENUM('license', 'bar_card', 'id_card', 'other')`,
    );
    await queryRunner.query(`
      CREATE TABLE "LawyerDocuments" (
        "id" SERIAL PRIMARY KEY,
        "lawyerProfileId" integer NOT NULL REFERENCES "LawyerProfiles"("id") ON DELETE CASCADE,
        "type" "public"."lawyerdocuments_type_enum" NOT NULL,
        "objectKey" character varying NOT NULL UNIQUE,
        "fileName" character varying NOT NULL,
        "mimeType" character varying NOT NULL,
        "size" integer NOT NULL,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_LawyerDocuments_lawyerProfileId" ON "LawyerDocuments" ("lawyerProfileId")`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."lawyerverificationrequests_status_enum" AS ENUM('pending', 'approved', 'rejected')`,
    );
    await queryRunner.query(`
      CREATE TABLE "LawyerVerificationRequests" (
        "id" SERIAL PRIMARY KEY,
        "lawyerProfileId" integer NOT NULL REFERENCES "LawyerProfiles"("id") ON DELETE CASCADE,
        "snapshot" jsonb NOT NULL,
        "status" "public"."lawyerverificationrequests_status_enum" NOT NULL DEFAULT 'pending',
        "reason" text,
        "reviewedById" integer REFERENCES "Users"("id") ON DELETE SET NULL,
        "submittedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "reviewedAt" TIMESTAMPTZ
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_LawyerVerificationRequests_lawyerProfileId" ON "LawyerVerificationRequests" ("lawyerProfileId")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_LawyerVerificationRequests_one_pending" ON "LawyerVerificationRequests" ("lawyerProfileId") WHERE "status" = 'pending'`,
    );

    await queryRunner.query(`
      CREATE TABLE "LawyerPracticeAreas" (
        "lawyerProfileId" integer NOT NULL REFERENCES "LawyerProfiles"("id") ON DELETE CASCADE,
        "practiceAreaId" integer NOT NULL REFERENCES "PracticeAreas"("id") ON DELETE RESTRICT,
        PRIMARY KEY ("lawyerProfileId", "practiceAreaId")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_LawyerPracticeAreas_practiceAreaId" ON "LawyerPracticeAreas" ("practiceAreaId")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "LawyerPracticeAreas"`);
    await queryRunner.query(`DROP TABLE "LawyerVerificationRequests"`);
    await queryRunner.query(
      `DROP TYPE "public"."lawyerverificationrequests_status_enum"`,
    );
    await queryRunner.query(`DROP TABLE "LawyerDocuments"`);
    await queryRunner.query(`DROP TYPE "public"."lawyerdocuments_type_enum"`);
    await queryRunner.query(`DROP TABLE "LawyerExperiences"`);
    await queryRunner.query(`DROP TYPE "public"."lawyerexperiences_type_enum"`);
    await queryRunner.query(`DROP TABLE "LawyerProfiles"`);
    await queryRunner.query(
      `DROP TYPE "public"."lawyerprofiles_availabilitystatus_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."lawyerprofiles_verificationstatus_enum"`,
    );
  }
}
