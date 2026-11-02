import { MigrationInterface, QueryRunner } from 'typeorm';

// Education and work entries reviewed like credentials (phase2-data-model.md
// §5): once a lawyer is approved, adding, editing or removing one goes
// through a credential update request, and nothing changes on the public
// profile until an admin approves it.
//
// - LawyerExperiences gets the same status / proposed-by / superseded-by
//   columns LawyerDocuments got in migration 034, plus the workplace
//   `address` (required for a current workplace, checked by the admin).
// - A `degree` document type backs education entries.
// - Open credential update requests get an empty supersedeExperienceIds, so
//   their proposed changes keep one shape.
//
// The document type enum is rebuilt rather than extended with ALTER TYPE …
// ADD VALUE (the convention for every enum change here).
export class AddExperienceReviewAndDegreeDocuments1700000000048 implements MigrationInterface {
  name = 'AddExperienceReviewAndDegreeDocuments1700000000048';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."lawyerexperiences_status_enum" AS ENUM('active', 'pending', 'superseded')`,
    );
    await queryRunner.query(`
      ALTER TABLE "LawyerExperiences"
        ADD "address" character varying,
        ADD "status" "public"."lawyerexperiences_status_enum" NOT NULL DEFAULT 'active',
        ADD "proposedByRequestId" integer REFERENCES "LawyerVerificationRequests"("id") ON DELETE SET NULL,
        ADD "supersededByRequestId" integer REFERENCES "LawyerVerificationRequests"("id") ON DELETE SET NULL,
        ADD "supersededAt" TIMESTAMPTZ
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_LawyerExperiences_proposedByRequestId" ON "LawyerExperiences" ("proposedByRequestId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_LawyerExperiences_supersededByRequestId" ON "LawyerExperiences" ("supersededByRequestId")`,
    );

    await this.replaceDocumentTypeEnum(queryRunner, [
      'license',
      'bar_card',
      'id_card',
      'degree',
      'other',
    ]);

    await queryRunner.query(`
      UPDATE "LawyerVerificationRequests"
        SET "proposedChanges" = "proposedChanges" || '{"supersedeExperienceIds": []}'::jsonb
        WHERE "proposedChanges" IS NOT NULL
          AND NOT "proposedChanges" ? 'supersedeExperienceIds'
    `);
  }

  // Proposed and replaced entries have no place in the old schema and are
  // dropped; degree documents become "other".
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "LawyerVerificationRequests"
        SET "proposedChanges" = "proposedChanges" - 'supersedeExperienceIds'
        WHERE "proposedChanges" IS NOT NULL
    `);
    await queryRunner.query(
      `UPDATE "LawyerDocuments" SET "type" = 'other' WHERE "type" = 'degree'`,
    );
    await this.replaceDocumentTypeEnum(queryRunner, [
      'license',
      'bar_card',
      'id_card',
      'other',
    ]);
    await queryRunner.query(
      `DELETE FROM "LawyerExperiences" WHERE "status" <> 'active'`,
    );
    await queryRunner.query(`
      ALTER TABLE "LawyerExperiences"
        DROP COLUMN "supersededAt",
        DROP COLUMN "supersededByRequestId",
        DROP COLUMN "proposedByRequestId",
        DROP COLUMN "status",
        DROP COLUMN "address"
    `);
    await queryRunner.query(
      `DROP TYPE "public"."lawyerexperiences_status_enum"`,
    );
  }

  private async replaceDocumentTypeEnum(
    queryRunner: QueryRunner,
    values: string[],
  ): Promise<void> {
    const list = values.map((value) => `'${value}'`).join(', ');
    await queryRunner.query(
      `ALTER TYPE "public"."lawyerdocuments_type_enum" RENAME TO "lawyerdocuments_type_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."lawyerdocuments_type_enum" AS ENUM(${list})`,
    );
    await queryRunner.query(
      `ALTER TABLE "LawyerDocuments" ALTER COLUMN "type" TYPE "public"."lawyerdocuments_type_enum" USING "type"::text::"public"."lawyerdocuments_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."lawyerdocuments_type_enum_old"`,
    );
  }
}
