import { MigrationInterface, QueryRunner } from 'typeorm';

// Requires the pgvector extension (Postgres must be running the
// pgvector/pgvector:pg15 image — see docker-compose.yml).
export class CreateDocumentChunksTable1700000000005
  implements MigrationInterface
{
  name = 'CreateDocumentChunksTable1700000000005';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS vector`);
    await queryRunner.query(
      `CREATE TABLE "document_chunks" ("id" SERIAL NOT NULL, "document_id" integer NOT NULL, "content" text NOT NULL, "metadata" jsonb NOT NULL, "embedding" vector(768), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_document_chunks_id" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_document_chunks_document_id" ON "document_chunks" ("document_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "document_chunks" ADD CONSTRAINT "FK_document_chunks_document_id" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "document_chunks" DROP CONSTRAINT "FK_document_chunks_document_id"`,
    );
    await queryRunner.query(`DROP INDEX "idx_document_chunks_document_id"`);
    await queryRunner.query(`DROP TABLE "document_chunks"`);
  }
}
