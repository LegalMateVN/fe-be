import { MigrationInterface, QueryRunner } from 'typeorm';

// phase2-data-model.md §4: the "past" lists put what ended last first, so a
// consultation that was just cancelled, completed or disputed sits on top.
// updatedAt can't say that (the settlement cron bumps it days later), so
// each status change now stamps its own time.
//
// Existing rows take the time of their last STATUS_CHANGED event; rows
// written without events (the demo seed) fall back to completedAt, then
// to updatedAt (nothing touches a cancelled, rejected or expired row
// after it ends).
export class ConsultationStatusChangedAt1700000000052 implements MigrationInterface {
  name = 'ConsultationStatusChangedAt1700000000052';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "Consultations" ADD "statusChangedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()`,
    );
    await queryRunner.query(
      `UPDATE "Consultations" c SET "statusChangedAt" = COALESCE(
         (SELECT MAX(e."createdAt") FROM "ConsultationEvents" e
           WHERE e."consultationId" = c."id" AND e."type" = 'status_changed'),
         c."completedAt",
         c."updatedAt"
       )`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_Consultations_user_statusChangedAt" ON "Consultations" ("userId", "statusChangedAt")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_Consultations_lawyer_statusChangedAt" ON "Consultations" ("lawyerProfileId", "statusChangedAt")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_Consultations_lawyer_statusChangedAt"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_Consultations_user_statusChangedAt"`,
    );
    await queryRunner.query(
      `ALTER TABLE "Consultations" DROP COLUMN "statusChangedAt"`,
    );
  }
}
