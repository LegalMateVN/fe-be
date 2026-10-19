import { MigrationInterface, QueryRunner } from 'typeorm';

// Single-row table (id is always 1, enforced by the CHECK) holding every
// business parameter admins can tune — same pattern as
// GeminiProviderSettings. Defaults are the values agreed in
// phase2-data-model.md §1. Money columns are bigint VND.
export class CreatePlatformSettingsTable1700000000032 implements MigrationInterface {
  name = 'CreatePlatformSettingsTable1700000000032';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "PlatformSettings" (
        "id" integer PRIMARY KEY CHECK ("id" = 1),
        "platformFeePercent" numeric(5,2) NOT NULL DEFAULT 10,
        "minServicePrice" bigint NOT NULL DEFAULT 50000,
        "maxServicePrice" bigint NOT NULL DEFAULT 10000000,
        "requestResponseHours" integer NOT NULL DEFAULT 24,
        "instantResponseSeconds" integer NOT NULL DEFAULT 120,
        "cancelCutoffMinutes" integer NOT NULL DEFAULT 30,
        "slotStepMinutes" integer NOT NULL DEFAULT 30,
        "reminderBeforeMinutes" integer NOT NULL DEFAULT 10,
        "scheduleHorizonDays" integer NOT NULL DEFAULT 14,
        "joinEarlyMinutes" integer NOT NULL DEFAULT 5,
        "earningHoldHours" integer NOT NULL DEFAULT 72,
        "minWithdrawalAmount" bigint NOT NULL DEFAULT 50000,
        "dailyWithdrawalLimit" bigint NOT NULL DEFAULT 20000000,
        "updatedById" integer REFERENCES "Users"("id") ON DELETE SET NULL,
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`INSERT INTO "PlatformSettings" ("id") VALUES (1)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "PlatformSettings"`);
  }
}
