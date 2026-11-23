import { MigrationInterface, QueryRunner } from 'typeorm';

// Sign-up now requires agreeing to the terms of use, the privacy policy and,
// for lawyers, the lawyer rules (src/modules/legal). Consent must be an
// explicit act that can be shown later (Luật Bảo vệ dữ liệu cá nhân
// 91/2025/QH15, Điều 9: silence is not consent), so the account keeps when
// it agreed and to which version of the documents. Null for accounts made
// before this (and for admins, who never sign up), which are not asked again.
export class AddTermsAcceptanceToUsers1700000000058 implements MigrationInterface {
  name = 'AddTermsAcceptanceToUsers1700000000058';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "Users" ADD "termsAcceptedAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "Users" ADD "termsVersion" character varying(32)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "Users" DROP COLUMN "termsVersion"`);
    await queryRunner.query(
      `ALTER TABLE "Users" DROP COLUMN "termsAcceptedAt"`,
    );
  }
}
