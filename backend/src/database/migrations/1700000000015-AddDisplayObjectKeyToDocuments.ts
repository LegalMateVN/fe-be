import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDisplayObjectKeyToDocuments1700000000015 implements MigrationInterface {
  name = 'AddDisplayObjectKeyToDocuments1700000000015';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "documents" ADD "displayObjectKey" character varying`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "documents" DROP COLUMN "displayObjectKey"`,
    );
  }
}
