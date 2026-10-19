import { MigrationInterface, QueryRunner } from 'typeorm';

// In-app notifications. Stores only `type` + `data` (the parameters, e.g. a
// rejection reason) — no pre-rendered title/body — because the recipient's
// UI language isn't known when the system creates the notification; the FE
// renders the text from its own translations by `type`. `type` is a plain
// varchar rather than an enum since new types are added with every phase.
export class CreateNotificationsTable1700000000033 implements MigrationInterface {
  name = 'CreateNotificationsTable1700000000033';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "Notifications" (
        "id" SERIAL PRIMARY KEY,
        "userId" integer NOT NULL REFERENCES "Users"("id") ON DELETE CASCADE,
        "type" character varying NOT NULL,
        "data" jsonb NOT NULL DEFAULT '{}',
        "readAt" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_Notifications_userId_createdAt" ON "Notifications" ("userId", "createdAt" DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_Notifications_userId_unread" ON "Notifications" ("userId") WHERE "readAt" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "Notifications"`);
  }
}
