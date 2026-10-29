import { MigrationInterface, QueryRunner } from 'typeorm';

// Step 6 of phase2-data-model.md §8: the tables realtime chat needs. The
// messages themselves live in MongoDB (§3.2), so only the two Postgres
// sides are here.
//
// - "Conversations": one thread per (client, lawyer) pair, kept across
//   consultations so both sides can read back what was said (§3.2). The
//   people are kept records (RESTRICT), see §7 — a thread outlives a
//   deleted account on purpose, it is evidence in a dispute.
// - "Consultations"."conversationId" ties a hire to its thread. Nullable
//   because rows booked before this step have no thread; the backfill
//   below gives every existing pair one.
// - "RealtimeDevices": one row per browser tab currently open, used to
//   issue an Agora token for exactly that tab and to know where to send a
//   hint (§4, realtime). Pure routing state with a heartbeat, so it goes
//   away with the account (CASCADE) and a cron prunes stale rows.
export class CreateRealtimeChatTables1700000000045 implements MigrationInterface {
  name = 'CreateRealtimeChatTables1700000000045';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "Conversations" (
        "id" SERIAL PRIMARY KEY,
        "slug" uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
        "userId" integer NOT NULL REFERENCES "Users"("id") ON DELETE RESTRICT,
        "lawyerProfileId" integer NOT NULL REFERENCES "LawyerProfiles"("id") ON DELETE RESTRICT,
        "lastMessageAt" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_Conversations_pair" ON "Conversations" ("userId", "lawyerProfileId")`,
    );
    // The client's and the lawyer's inbox, newest thread first. Threads
    // never spoken in sort last (NULLS LAST matches the default DESC).
    await queryRunner.query(
      `CREATE INDEX "IDX_Conversations_user_lastMessage" ON "Conversations" ("userId", "lastMessageAt" DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_Conversations_lawyer_lastMessage" ON "Conversations" ("lawyerProfileId", "lastMessageAt" DESC)`,
    );

    await queryRunner.query(
      `ALTER TABLE "Consultations" ADD "conversationId" integer REFERENCES "Conversations"("id") ON DELETE RESTRICT`,
    );
    // Give the pairs that already hired each other their thread, so a
    // consultation booked before this step opens a chat room too.
    await queryRunner.query(`
      INSERT INTO "Conversations" ("userId", "lawyerProfileId")
      SELECT DISTINCT "userId", "lawyerProfileId" FROM "Consultations"
      ON CONFLICT ("userId", "lawyerProfileId") DO NOTHING
    `);
    await queryRunner.query(`
      UPDATE "Consultations" c SET "conversationId" = v."id"
      FROM "Conversations" v
      WHERE v."userId" = c."userId" AND v."lawyerProfileId" = c."lawyerProfileId"
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_Consultations_conversationId" ON "Consultations" ("conversationId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "RealtimeDevices" (
        "id" SERIAL PRIMARY KEY,
        "userId" integer NOT NULL REFERENCES "Users"("id") ON DELETE CASCADE,
        "deviceId" uuid NOT NULL,
        "lastSeenAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_RealtimeDevices_user_device" ON "RealtimeDevices" ("userId", "deviceId")`,
    );
    // The prune cron scans by age; routing a hint scans by user.
    await queryRunner.query(
      `CREATE INDEX "IDX_RealtimeDevices_lastSeenAt" ON "RealtimeDevices" ("lastSeenAt")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "RealtimeDevices"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_Consultations_conversationId"`,
    );
    await queryRunner.query(
      `ALTER TABLE "Consultations" DROP COLUMN "conversationId"`,
    );
    await queryRunner.query(`DROP TABLE "Conversations"`);
  }
}
