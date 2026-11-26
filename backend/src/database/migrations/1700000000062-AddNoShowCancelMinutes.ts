import { MigrationInterface, QueryRunner } from 'typeorm';

// How long into a consultation the lawyer has to turn up — send a message,
// call, or answer a call — before the client may cancel it with a full
// refund (phase2-data-model.md §4, "Vắng mặt"). The lawyer is reminded a
// few minutes before.
export class AddNoShowCancelMinutes1700000000062 implements MigrationInterface {
  name = 'AddNoShowCancelMinutes1700000000062';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "PlatformSettings" ADD "noShowCancelMinutes" integer NOT NULL DEFAULT 10`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "PlatformSettings" DROP COLUMN "noShowCancelMinutes"`,
    );
  }
}
