import { MigrationInterface, QueryRunner } from 'typeorm';

// keycloak-auth.md: passwords move to Keycloak. "keycloakId" is the "sub" of
// the account's Keycloak tokens; null until the account is created there (a
// new sign-up) or carried over at its first sign-in after this change.
// "password" keeps the bcrypt hash of an account not carried over yet, and is
// cleared once it is.
export class UserKeycloakId1700000000050 implements MigrationInterface {
  name = 'UserKeycloakId1700000000050';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "Users" ADD "keycloakId" uuid`);
    await queryRunner.query(
      `ALTER TABLE "Users" ADD CONSTRAINT "UQ_Users_keycloakId" UNIQUE ("keycloakId")`,
    );
    await queryRunner.query(
      `ALTER TABLE "Users" ALTER COLUMN "password" DROP NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // An account whose password only Keycloak knows cannot get a hash back:
    // it is left with one no password matches.
    await queryRunner.query(
      `UPDATE "Users" SET "password" = '' WHERE "password" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "Users" ALTER COLUMN "password" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "Users" DROP CONSTRAINT "UQ_Users_keycloakId"`,
    );
    await queryRunner.query(`ALTER TABLE "Users" DROP COLUMN "keycloakId"`);
  }
}
