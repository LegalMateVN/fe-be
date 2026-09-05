import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPageProgressToDocuments1700000000012
  implements MigrationInterface
{
  name = 'AddPageProgressToDocuments1700000000012';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "documents" ADD "totalPages" integer`);
    await queryRunner.query(
      `ALTER TABLE "documents" ADD "processedPages" integer NOT NULL DEFAULT 0`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "documents" DROP COLUMN "processedPages"`,
    );
    await queryRunner.query(`ALTER TABLE "documents" DROP COLUMN "totalPages"`);
  }
}
