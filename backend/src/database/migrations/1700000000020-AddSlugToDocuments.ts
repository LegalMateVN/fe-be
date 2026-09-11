import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSlugToDocuments1700000000020 implements MigrationInterface {
  name = 'AddSlugToDocuments1700000000020';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "documents" ADD "slug" uuid NOT NULL DEFAULT gen_random_uuid()`,
    );
    await queryRunner.query(
      `ALTER TABLE "documents" ADD CONSTRAINT "UQ_documents_slug" UNIQUE ("slug")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "documents" DROP CONSTRAINT "UQ_documents_slug"`,
    );
    await queryRunner.query(`ALTER TABLE "documents" DROP COLUMN "slug"`);
  }
}
