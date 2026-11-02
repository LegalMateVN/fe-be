import { MigrationInterface, QueryRunner } from 'typeorm';

// Step 8 of phase2-data-model.md §8: the calls made inside a consultation
// (§4, "Gọi điện trong phiên"). One row per call, including the ones
// nobody picked up, so the log can say "không trả lời" and a dispute has
// something to read.
//
// The call is a record OF a consultation, not personal data of its own:
// "consultationId" is CASCADE like "ConsultationEvents", and
// "startedById" / "endedById" are plain ints without a foreign key (same
// as "ConsultationEvents"."actorId"), so account deletion (§7) has
// nothing to decide here.
export class CreateConsultationCallSessions1700000000046 implements MigrationInterface {
  name = 'CreateConsultationCallSessions1700000000046';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "public"."consultationcallsessions_endreason_enum" AS ENUM(
        'hung_up', 'declined', 'cancelled', 'no_answer', 'session_ended'
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "ConsultationCallSessions" (
        "id" SERIAL PRIMARY KEY,
        "consultationId" integer NOT NULL REFERENCES "Consultations"("id") ON DELETE CASCADE,
        "roomId" uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
        "startedById" integer NOT NULL,
        "startedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "answeredAt" TIMESTAMPTZ,
        "endedById" integer,
        "endedAt" TIMESTAMPTZ,
        "endReason" "public"."consultationcallsessions_endreason_enum",
        "durationSeconds" integer
      )
    `);
    // At most one open call per consultation: two people pressing call at
    // the same moment means the second one reads the first one's row and
    // becomes the one who answers. The sweep cron also scans by this
    // index, since every open call is in it.
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_ConsultationCallSessions_open"
        ON "ConsultationCallSessions" ("consultationId")
        WHERE "endedAt" IS NULL
    `);
    // The consultation's calls, newest first, for the admin log.
    await queryRunner.query(
      `CREATE INDEX "IDX_ConsultationCallSessions_consultation" ON "ConsultationCallSessions" ("consultationId", "id" DESC)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "ConsultationCallSessions"`);
    await queryRunner.query(
      `DROP TYPE "public"."consultationcallsessions_endreason_enum"`,
    );
  }
}
