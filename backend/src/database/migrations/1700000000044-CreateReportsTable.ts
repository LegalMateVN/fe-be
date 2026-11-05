import { MigrationInterface, QueryRunner } from 'typeorm';

// Step 7b of phase2-data-model.md §8: a client's report about a lawyer,
// always about one of their consultations — so only someone who actually
// dealt with the lawyer can report them. category = dispute_refund is the
// dispute: it also puts the consultation in `disputed`, which stops the
// earning from being settled until an admin decides (§6).
//
// - One open report per consultation and category (partial unique index),
//   and one dispute per consultation ever: a dismissed dispute can't be
//   opened again.
// - Reports go with their consultation (CASCADE, like Reviews and
//   ConsultationEvents; the app never deletes consultations). The people
//   are kept records (RESTRICT), see §7.
// - refundAmount is what a decided dispute paid back to the client.
export class CreateReportsTable1700000000044 implements MigrationInterface {
  name = 'CreateReportsTable1700000000044';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."reports_category_enum" AS ENUM('misconduct', 'quality', 'dispute_refund', 'other')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."reports_status_enum" AS ENUM('open', 'reviewing', 'resolved', 'dismissed')`,
    );
    await queryRunner.query(`
      CREATE TABLE "Reports" (
        "id" SERIAL PRIMARY KEY,
        "reporterId" integer NOT NULL REFERENCES "Users"("id") ON DELETE RESTRICT,
        "lawyerProfileId" integer NOT NULL REFERENCES "LawyerProfiles"("id") ON DELETE RESTRICT,
        "consultationId" integer NOT NULL REFERENCES "Consultations"("id") ON DELETE CASCADE,
        "category" "public"."reports_category_enum" NOT NULL,
        "description" text NOT NULL,
        "status" "public"."reports_status_enum" NOT NULL DEFAULT 'open',
        "adminNote" text,
        "refundAmount" bigint CHECK ("refundAmount" > 0),
        "resolvedById" integer REFERENCES "Users"("id") ON DELETE SET NULL,
        "resolvedAt" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_Reports_open_per_category" ON "Reports" ("consultationId", "category") WHERE "status" IN ('open', 'reviewing')`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_Reports_one_dispute" ON "Reports" ("consultationId") WHERE "category" = 'dispute_refund'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_Reports_status_createdAt" ON "Reports" ("status", "createdAt" DESC)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "Reports"`);
    await queryRunner.query(`DROP TYPE "public"."reports_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."reports_category_enum"`);
  }
}
