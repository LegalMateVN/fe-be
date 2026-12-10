import { MigrationInterface, QueryRunner } from 'typeorm';

// accountant-voucher.md § A3: who did what with the money, and when. One row
// per staff (or system) action, written in the same transaction as the
// action itself.
//
// Append-only: a trigger refuses UPDATE, DELETE and TRUNCATE, so not even
// the API's own database user can rewrite the record. There is no API to
// change a row either.
//
// The actor's role, email and name are copied in at the time of the action,
// so the row still says who it was after that account changes. actorId has
// no foreign key on purpose: a key would stop a Users row from ever being
// hard-deleted again (the backend e2e specs delete their test accountants),
// and staff accounts are never deleted in production anyway.
export class AuditLogs1700000000070 implements MigrationInterface {
  name = 'AuditLogs1700000000070';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "AuditLogs" (
        "id" BIGSERIAL PRIMARY KEY,
        "actorId" integer,
        "actorRole" varchar(32) NOT NULL,
        "actorEmail" varchar(255),
        "actorName" varchar(255),
        "action" varchar(64) NOT NULL,
        "targetType" varchar(32) NOT NULL,
        "targetId" integer,
        "batchId" integer,
        "data" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "ip" varchar(64),
        "userAgent" varchar(512),
        "createdAt" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_AuditLogs_createdAt" ON "AuditLogs" ("createdAt" DESC, "id" DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_AuditLogs_target" ON "AuditLogs" ("targetType", "targetId", "createdAt")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_AuditLogs_actor" ON "AuditLogs" ("actorId", "createdAt")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_AuditLogs_batch" ON "AuditLogs" ("batchId") WHERE "batchId" IS NOT NULL`,
    );

    await queryRunner.query(`
      CREATE FUNCTION "audit_logs_append_only"() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'AuditLogs is append-only: % is not allowed', TG_OP
          USING ERRCODE = 'insufficient_privilege';
      END;
      $$
    `);
    await queryRunner.query(`
      CREATE TRIGGER "TR_AuditLogs_append_only"
        BEFORE UPDATE OR DELETE ON "AuditLogs"
        FOR EACH ROW EXECUTE FUNCTION "audit_logs_append_only"()
    `);
    await queryRunner.query(`
      CREATE TRIGGER "TR_AuditLogs_no_truncate"
        BEFORE TRUNCATE ON "AuditLogs"
        FOR EACH STATEMENT EXECUTE FUNCTION "audit_logs_append_only"()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Dropping the table drops its triggers with it.
    await queryRunner.query(`DROP TABLE "AuditLogs"`);
    await queryRunner.query(`DROP FUNCTION "audit_logs_append_only"()`);
  }
}
