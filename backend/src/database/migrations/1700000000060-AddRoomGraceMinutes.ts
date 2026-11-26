import { MigrationInterface, QueryRunner } from 'typeorm';

// How long a consultation's room stays open after its end time
// (phase2-data-model.md §4, "Kết thúc"): a few minutes to finish the
// sentence, then messages and calls close while the lawyer can still send
// the outcome.
export class AddRoomGraceMinutes1700000000060 implements MigrationInterface {
  name = 'AddRoomGraceMinutes1700000000060';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "PlatformSettings" ADD "roomGraceMinutes" integer NOT NULL DEFAULT 5`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "PlatformSettings" DROP COLUMN "roomGraceMinutes"`,
    );
  }
}
