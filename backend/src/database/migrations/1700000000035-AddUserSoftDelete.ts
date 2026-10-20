import { MigrationInterface, QueryRunner } from 'typeorm';

// Deleting an account is a soft delete: the row stays (blocked from login,
// restorable by an admin) until AccountPurgeService anonymizes it once the
// grace period has passed. deletedById tells a self-deletion (= the user's own
// id) from an admin's; a self-deletion may also carry a reason picked from a
// list, plus the user's own words when the reason is "other".
//
// The purge anonymizes instead of deleting the row so that records which must
// outlive the account (consultations, wallet transactions — steps 4–5) keep a
// valid foreign key; dateOfBirth becomes nullable for that, since it is
// cleared along with the rest of the personal data.
export class AddUserSoftDelete1700000000035 implements MigrationInterface {
  name = 'AddUserSoftDelete1700000000035';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "users_deletionreason_enum" AS ENUM (
        'no_longer_needed', 'found_alternative', 'poor_experience',
        'privacy_concern', 'other'
      )
    `);
    await queryRunner.query(`
      ALTER TABLE "Users"
        ADD "deletedAt" TIMESTAMPTZ,
        ADD "deletedById" integer REFERENCES "Users"("id") ON DELETE SET NULL,
        ADD "deletionReason" "users_deletionreason_enum",
        ADD "deletionNote" text,
        ADD "anonymizedAt" TIMESTAMPTZ,
        ALTER COLUMN "dateOfBirth" DROP NOT NULL
    `);
    // The purge job's scan: deleted, not yet anonymized.
    await queryRunner.query(
      `CREATE INDEX "IDX_Users_pending_purge" ON "Users" ("deletedAt") WHERE "deletedAt" IS NOT NULL AND "anonymizedAt" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_Users_pending_purge"`);
    // Anonymized rows have no date of birth to restore; give them a
    // placeholder so NOT NULL can come back.
    await queryRunner.query(
      `UPDATE "Users" SET "dateOfBirth" = '1900-01-01' WHERE "dateOfBirth" IS NULL`,
    );
    await queryRunner.query(`
      ALTER TABLE "Users"
        ALTER COLUMN "dateOfBirth" SET NOT NULL,
        DROP COLUMN "anonymizedAt",
        DROP COLUMN "deletionNote",
        DROP COLUMN "deletionReason",
        DROP COLUMN "deletedById",
        DROP COLUMN "deletedAt"
    `);
    await queryRunner.query(`DROP TYPE "users_deletionreason_enum"`);
  }
}
