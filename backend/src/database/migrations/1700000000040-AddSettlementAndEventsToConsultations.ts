import { MigrationInterface, QueryRunner } from 'typeorm';

// Step 4 of phase2-data-model.md §8, with the booking flow that now moves
// money through the wallet (§6):
//
// - settlementStatus says where a consultation's money is, separate from
//   the lifecycle status (§2.3); settleAt is when a released earning
//   becomes withdrawable (completedAt + earningHoldHours), set on release.
//   Rows booked before this step (demo data) are backfilled from their
//   status.
// - ConsultationEvents is the write-once log of what happened in a
//   consultation, used for no-show checks and as evidence in disputes.
//   Events go with their consultation (CASCADE, like Reviews); consultations
//   themselves are never deleted by the app. The actor is a kept record
//   (RESTRICT), null when the system acted (cron).
export class AddSettlementAndEventsToConsultations1700000000040 implements MigrationInterface {
  name = 'AddSettlementAndEventsToConsultations1700000000040';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."consultations_settlementstatus_enum" AS ENUM('held', 'released', 'settled', 'refunded', 'partially_refunded')`,
    );
    await queryRunner.query(
      `ALTER TABLE "Consultations" ADD "settlementStatus" "public"."consultations_settlementstatus_enum"`,
    );
    await queryRunner.query(`
      UPDATE "Consultations" SET "settlementStatus" = CASE
        WHEN "status" IN ('completed', 'disputed') THEN 'settled'
        WHEN "status" IN ('rejected', 'expired', 'cancelled') THEN 'refunded'
        ELSE 'held'
      END::"public"."consultations_settlementstatus_enum"
    `);
    await queryRunner.query(
      `ALTER TABLE "Consultations" ALTER COLUMN "settlementStatus" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "Consultations" ADD "settleAt" TIMESTAMPTZ`,
    );
    await queryRunner.query(`
      UPDATE "Consultations" c SET "settleAt" = c."completedAt" + make_interval(hours => s."earningHoldHours")
      FROM "PlatformSettings" s
      WHERE s."id" = 1 AND c."completedAt" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "ConsultationEvents" (
        "id" SERIAL PRIMARY KEY,
        "consultationId" integer NOT NULL REFERENCES "Consultations"("id") ON DELETE CASCADE,
        "type" character varying NOT NULL,
        "actorId" integer REFERENCES "Users"("id") ON DELETE RESTRICT,
        "metadata" jsonb NOT NULL DEFAULT '{}',
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_ConsultationEvents_consultation_createdAt" ON "ConsultationEvents" ("consultationId", "createdAt")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "ConsultationEvents"`);
    await queryRunner.query(
      `ALTER TABLE "Consultations" DROP COLUMN "settleAt"`,
    );
    await queryRunner.query(
      `ALTER TABLE "Consultations" DROP COLUMN "settlementStatus"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."consultations_settlementstatus_enum"`,
    );
  }
}
