import { MigrationInterface, QueryRunner } from 'typeorm';

// Links between documents of the store ("Liên kết văn bản cũ"): a newer
// document replaces or amends an older one. Additive only: a new table and
// a nullable column remembering which validity fields the links set.
export class DocumentRelations1700000000056 implements MigrationInterface {
  name = 'DocumentRelations1700000000056';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."document_relations_type_enum" AS ENUM('replaces', 'amends')`,
    );
    await queryRunner.query(
      `CREATE TABLE "document_relations" ("id" SERIAL NOT NULL, "fromDocumentId" integer NOT NULL, "toDocumentId" integer NOT NULL, "type" "public"."document_relations_type_enum" NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_document_relations_id" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_document_relations_from_to" ON "document_relations" ("fromDocumentId", "toDocumentId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_document_relations_to" ON "document_relations" ("toDocumentId")`,
    );
    await queryRunner.query(
      `ALTER TABLE "document_relations" ADD CONSTRAINT "FK_document_relations_from" FOREIGN KEY ("fromDocumentId") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "document_relations" ADD CONSTRAINT "FK_document_relations_to" FOREIGN KEY ("toDocumentId") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "documents" ADD "linkedValidity" jsonb`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "documents" DROP COLUMN "linkedValidity"`,
    );
    await queryRunner.query(`DROP TABLE "document_relations"`);
    await queryRunner.query(
      `DROP TYPE "public"."document_relations_type_enum"`,
    );
  }
}
