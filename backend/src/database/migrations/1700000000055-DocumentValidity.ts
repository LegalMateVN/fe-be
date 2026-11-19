import { MigrationInterface, QueryRunner } from 'typeorm';

// Validity of a legal document (ai-upgrade-plan.md Phần 4, mục E): số
// hiệu, ngày ban hành, ngày hiệu lực, ngày hết hiệu lực, tình trạng and the
// document that replaced it. Additive only: every existing document starts
// as "in force" with the other fields empty, until the admin fills them in.
export class DocumentValidity1700000000055 implements MigrationInterface {
  name = 'DocumentValidity1700000000055';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."documents_validitystatus_enum" AS ENUM('in_force', 'expired', 'partially_expired')`,
    );
    await queryRunner.query(
      `ALTER TABLE "documents" ADD "validityStatus" "public"."documents_validitystatus_enum" NOT NULL DEFAULT 'in_force'`,
    );
    await queryRunner.query(
      `ALTER TABLE "documents" ADD "documentNumber" character varying(100)`,
    );
    await queryRunner.query(`ALTER TABLE "documents" ADD "issuedDate" date`);
    await queryRunner.query(`ALTER TABLE "documents" ADD "effectiveDate" date`);
    await queryRunner.query(`ALTER TABLE "documents" ADD "expiredDate" date`);
    await queryRunner.query(
      `ALTER TABLE "documents" ADD "replacedBy" character varying(255)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "documents" DROP COLUMN "replacedBy"`);
    await queryRunner.query(
      `ALTER TABLE "documents" DROP COLUMN "expiredDate"`,
    );
    await queryRunner.query(
      `ALTER TABLE "documents" DROP COLUMN "effectiveDate"`,
    );
    await queryRunner.query(`ALTER TABLE "documents" DROP COLUMN "issuedDate"`);
    await queryRunner.query(
      `ALTER TABLE "documents" DROP COLUMN "documentNumber"`,
    );
    await queryRunner.query(
      `ALTER TABLE "documents" DROP COLUMN "validityStatus"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."documents_validitystatus_enum"`,
    );
  }
}
