import { MigrationInterface, QueryRunner } from 'typeorm';

// Backs the per-user token quota (anti-abuse — see
// UserService.ensureWithinTokenQuota/recordTokenUsage): a fixed 5-hour
// window (length configurable via TOKEN_QUOTA_WINDOW_HOURS) tracking how
// many tokens this user has burned since tokenWindowStart. Nullable
// tokenWindowStart (not defaulted to now()) so an existing user's first
// chat request after this migration starts a fresh window instead of
// inheriting the migration's run time.
export class AddTokenQuotaToUsers1700000000028 implements MigrationInterface {
  name = 'AddTokenQuotaToUsers1700000000028';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "Users" ADD "tokenWindowStart" TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TABLE "Users" ADD "tokensUsedInWindow" integer NOT NULL DEFAULT 0`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "Users" DROP COLUMN "tokensUsedInWindow"`,
    );
    await queryRunner.query(
      `ALTER TABLE "Users" DROP COLUMN "tokenWindowStart"`,
    );
  }
}
