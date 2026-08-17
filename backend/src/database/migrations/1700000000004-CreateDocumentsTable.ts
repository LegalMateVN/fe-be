import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDocumentsTable1700000000004 implements MigrationInterface {
  name = 'CreateDocumentsTable1700000000004';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."documents_ingestionstatus_enum" AS ENUM('pending', 'processing', 'completed', 'failed')`,
    );
    await queryRunner.query(
      `CREATE TABLE "documents" ("id" SERIAL NOT NULL, "title" character varying NOT NULL, "originalFileName" character varying NOT NULL, "objectKey" character varying NOT NULL, "mimeType" character varying NOT NULL, "size" integer NOT NULL, "ingestionStatus" "public"."documents_ingestionstatus_enum" NOT NULL DEFAULT 'pending', "ingestionError" text, "processedAt" TIMESTAMP, "isDeleted" boolean NOT NULL DEFAULT false, "uploadedAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_documents_id" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "documents"`);
    await queryRunner.query(
      `DROP TYPE "public"."documents_ingestionstatus_enum"`,
    );
  }
}
