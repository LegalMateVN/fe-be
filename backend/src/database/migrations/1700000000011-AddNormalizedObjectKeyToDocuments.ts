import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNormalizedObjectKeyToDocuments1700000000011 implements MigrationInterface {
  name = 'AddNormalizedObjectKeyToDocuments1700000000011';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "documents" ADD "normalizedObjectKey" character varying`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "documents" DROP COLUMN "normalizedObjectKey"`,
    );
  }
}
