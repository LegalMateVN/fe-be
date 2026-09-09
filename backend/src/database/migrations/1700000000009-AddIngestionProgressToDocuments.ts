import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIngestionProgressToDocuments1700000000009
  implements MigrationInterface
{
  name = 'AddIngestionProgressToDocuments1700000000009';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "documents" ADD "totalChunks" integer`,
    );
    await queryRunner.query(
      `ALTER TABLE "documents" ADD "processedChunks" integer NOT NULL DEFAULT 0`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "documents" DROP COLUMN "processedChunks"`,
    );
    await queryRunner.query(
      `ALTER TABLE "documents" DROP COLUMN "totalChunks"`,
    );
  }
}
