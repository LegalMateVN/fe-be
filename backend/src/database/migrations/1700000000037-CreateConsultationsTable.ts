import { MigrationInterface, QueryRunner } from 'typeorm';

// Step 4 of phase2-data-model.md §8: one row per hire (scheduled or
// instant), see §4 for the lifecycle.
//
// Price, fee % and the split are copied from the service and
// PlatformSettings at hire time, so a later price change never touches an
// existing consultation.
//
// Double booking is blocked by the database, not only by code: two users
// booking the same lawyer at the same time can both pass an in-code check.
// Only live consultations (requested / confirmed / in_progress) hold their
// time range; for the user too, so one person can't be in two sessions.
//
// Columns owned by later steps are added by those steps' migrations:
// settlementStatus / settleAt with the wallet (step 5), conversationId with
// realtime chat (step 6). ConsultationEvents comes with the lifecycle
// handlers that write it.
export class CreateConsultationsTable1700000000037 implements MigrationInterface {
  name = 'CreateConsultationsTable1700000000037';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."consultations_mode_enum" AS ENUM('scheduled', 'instant')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."consultations_channel_enum" AS ENUM('chat', 'call')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."consultations_status_enum" AS ENUM('requested', 'confirmed', 'in_progress', 'rejected', 'expired', 'cancelled', 'completed', 'disputed')`,
    );
    // RESTRICT on the people and the service: a consultation is money
    // history, so accounts and services are deactivated, never deleted,
    // once they have one.
    await queryRunner.query(`
      CREATE TABLE "Consultations" (
        "id" SERIAL PRIMARY KEY,
        "slug" uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
        "userId" integer NOT NULL REFERENCES "Users"("id") ON DELETE RESTRICT,
        "lawyerProfileId" integer NOT NULL REFERENCES "LawyerProfiles"("id") ON DELETE RESTRICT,
        "serviceId" integer NOT NULL REFERENCES "LawyerServices"("id") ON DELETE RESTRICT,
        "mode" "public"."consultations_mode_enum" NOT NULL,
        "channel" "public"."consultations_channel_enum" NOT NULL,
        "startAt" TIMESTAMPTZ NOT NULL,
        "endAt" TIMESTAMPTZ NOT NULL,
        "respondBy" TIMESTAMPTZ NOT NULL,
        "problemDescription" text NOT NULL,
        "serviceName" character varying NOT NULL,
        "price" bigint NOT NULL CHECK ("price" >= 0),
        "platformFeePercent" numeric(5,2) NOT NULL,
        "platformFee" bigint NOT NULL,
        "lawyerEarning" bigint NOT NULL,
        "status" "public"."consultations_status_enum" NOT NULL DEFAULT 'requested',
        "summary" text,
        "legalBasis" text,
        "recommendations" text,
        "summarySubmittedAt" TIMESTAMPTZ,
        "cancelledById" integer REFERENCES "Users"("id") ON DELETE SET NULL,
        "cancelReason" text,
        "completedAt" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "CHK_Consultations_range" CHECK ("endAt" > "startAt"),
        CONSTRAINT "CHK_Consultations_split" CHECK ("platformFee" >= 0 AND "lawyerEarning" >= 0 AND "platformFee" + "lawyerEarning" = "price")
      )
    `);
    await queryRunner.query(`
      ALTER TABLE "Consultations" ADD CONSTRAINT "EX_Consultations_lawyer_time"
        EXCLUDE USING gist ("lawyerProfileId" WITH =, tstzrange("startAt", "endAt") WITH &&)
        WHERE ("status" IN ('requested', 'confirmed', 'in_progress'))
    `);
    await queryRunner.query(`
      ALTER TABLE "Consultations" ADD CONSTRAINT "EX_Consultations_user_time"
        EXCLUDE USING gist ("userId" WITH =, tstzrange("startAt", "endAt") WITH &&)
        WHERE ("status" IN ('requested', 'confirmed', 'in_progress'))
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_Consultations_lawyer_startAt" ON "Consultations" ("lawyerProfileId", "startAt")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_Consultations_user_createdAt" ON "Consultations" ("userId", "createdAt")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_Consultations_status" ON "Consultations" ("status")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "Consultations"`);
    await queryRunner.query(`DROP TYPE "public"."consultations_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."consultations_channel_enum"`);
    await queryRunner.query(`DROP TYPE "public"."consultations_mode_enum"`);
  }
}
