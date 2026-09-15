import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCancellationToDocuments1700000000010 implements MigrationInterface {
  name = 'AddCancellationToDocuments1700000000010';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."documents_ingestionstatus_enum" ADD VALUE 'cancelled'`,
    );
    await queryRunner.query(
      `ALTER TABLE "documents" ADD "cancelRequested" boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "documents" DROP COLUMN "cancelRequested"`,
    );
    // Postgres doesn't support directly removing a value from an enum —
    // skipped in down, leaving the leftover 'cancelled' value in the type
    // (doesn't affect existing data, it just needs to no longer be used).
  }
}
