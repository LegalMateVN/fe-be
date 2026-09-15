import * as bcrypt from 'bcrypt';
import { MigrationInterface, QueryRunner } from 'typeorm';

// A default admin account (email "admin" / password "admin") so a new
// environment (DB wiped and recreated, first deploy...) always has a
// ready-made way into the admin portal without manual DB work. ONLY
// created when no user already uses exactly the email "admin" — doesn't
// touch a real admin who already registered (e.g. a dev's current admin
// account using a personal email, not "admin"). Change this password
// right after the first login in production — this is only meant as a
// bootstrap entry point, not a long-term account.
export class SeedDefaultAdminUser1700000000017 implements MigrationInterface {
  name = 'SeedDefaultAdminUser1700000000017';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const hashedPassword = await bcrypt.hash('admin', 10);

    await queryRunner.query(
      `
      INSERT INTO "Users" ("name", "email", "phone", "password", "dateOfBirth", "role")
      SELECT 'Admin', 'admin', '0000000000', $1, '2000-01-01', 'admin'
      WHERE NOT EXISTS (SELECT 1 FROM "Users" WHERE "email" = 'admin')
      `,
      [hashedPassword],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "Users" WHERE "email" = 'admin'`);
  }
}
