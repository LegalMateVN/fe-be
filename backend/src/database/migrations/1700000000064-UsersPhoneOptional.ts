import { MigrationInterface, QueryRunner } from 'typeorm';

// keycloak-auth.md, "Đăng nhập bằng Google": an account made through Google
// starts with only what Google gives (email, name) — no phone, like it has
// no date of birth. The owner can add one on the profile page; the email
// sign-up forms still ask for it.
export class UsersPhoneOptional1700000000064 implements MigrationInterface {
  name = 'UsersPhoneOptional1700000000064';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "Users" ALTER COLUMN "phone" DROP NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "Users" SET "phone" = '' WHERE "phone" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "Users" ALTER COLUMN "phone" SET NOT NULL`,
    );
  }
}
