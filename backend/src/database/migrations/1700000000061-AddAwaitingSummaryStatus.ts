import { MigrationInterface, QueryRunner } from 'typeorm';

// A consultation whose room has closed (endAt + roomGraceMinutes) with the
// outcome still to come (phase2-data-model.md §4, "Kết thúc"): no longer
// running, not finished either. The cron moves in_progress ones here as
// their room closes, those already overdue included on its first run, so
// nothing is updated here — the new value cannot be used in the
// transaction that adds it anyway.
//
// Not in the EX_Consultations_*_time constraints: the time is over, so it
// holds nobody's calendar.
export class AddAwaitingSummaryStatus1700000000061 implements MigrationInterface {
  name = 'AddAwaitingSummaryStatus1700000000061';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."consultations_status_enum" ADD VALUE IF NOT EXISTS 'awaiting_summary' AFTER 'in_progress'`,
    );
  }

  // Postgres cannot drop a value from an enum, and rebuilding the type
  // would mean rebuilding the time constraints that use it. The value
  // stays, unused: anything awaiting goes back to in progress, where it
  // came from.
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "Consultations" SET "status" = 'in_progress' WHERE "status" = 'awaiting_summary'`,
    );
  }
}
