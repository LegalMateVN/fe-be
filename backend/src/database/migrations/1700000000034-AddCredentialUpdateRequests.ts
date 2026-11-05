import { MigrationInterface, QueryRunner } from 'typeorm';

// Credential update requests (phase2-data-model.md §5): an approved lawyer
// proposes a new license number / bar association / documents, and nothing
// changes on the live profile until an admin approves it. Replaced
// documents are kept (status superseded), so the old and new versions stay
// visible side by side.
//
// - LawyerVerificationRequests gets a `type` (initial review vs update), the
//   proposed changes, and two statuses: `draft` (being prepared by the
//   lawyer) and `cancelled`. "One open request per profile" now covers
//   drafts too.
// - LawyerDocuments gets a `status` (active / pending / superseded) and
//   links to the update request that proposed it and the one that replaced
//   it.
//
// The request status enum is rebuilt instead of `ALTER TYPE ... ADD VALUE`,
// because a value added that way can't be used (here: by the new partial
// index) in the same transaction.
export class AddCredentialUpdateRequests1700000000034 implements MigrationInterface {
  name = 'AddCredentialUpdateRequests1700000000034';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "UQ_LawyerVerificationRequests_one_pending"`,
    );
    await this.replaceRequestStatusEnum(queryRunner, [
      'draft',
      'pending',
      'approved',
      'rejected',
      'cancelled',
    ]);
    await queryRunner.query(
      `CREATE TYPE "public"."lawyerverificationrequests_type_enum" AS ENUM('initial', 'update')`,
    );
    await queryRunner.query(`
      ALTER TABLE "LawyerVerificationRequests"
        ADD "type" "public"."lawyerverificationrequests_type_enum" NOT NULL DEFAULT 'initial',
        ADD "proposedChanges" jsonb
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_LawyerVerificationRequests_one_open" ON "LawyerVerificationRequests" ("lawyerProfileId") WHERE "status" IN ('draft', 'pending')`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."lawyerdocuments_status_enum" AS ENUM('active', 'pending', 'superseded')`,
    );
    await queryRunner.query(`
      ALTER TABLE "LawyerDocuments"
        ADD "status" "public"."lawyerdocuments_status_enum" NOT NULL DEFAULT 'active',
        ADD "proposedByRequestId" integer REFERENCES "LawyerVerificationRequests"("id") ON DELETE SET NULL,
        ADD "supersededByRequestId" integer REFERENCES "LawyerVerificationRequests"("id") ON DELETE SET NULL,
        ADD "supersededAt" TIMESTAMPTZ
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_LawyerDocuments_proposedByRequestId" ON "LawyerDocuments" ("proposedByRequestId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_LawyerDocuments_supersededByRequestId" ON "LawyerDocuments" ("supersededByRequestId")`,
    );
  }

  // The old schema has no notion of proposed or replaced documents, nor of
  // update requests: those rows are dropped (their MinIO files stay).
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "LawyerDocuments" WHERE "status" <> 'active'`,
    );
    await queryRunner.query(`
      ALTER TABLE "LawyerDocuments"
        DROP COLUMN "supersededAt",
        DROP COLUMN "supersededByRequestId",
        DROP COLUMN "proposedByRequestId",
        DROP COLUMN "status"
    `);
    await queryRunner.query(`DROP TYPE "public"."lawyerdocuments_status_enum"`);

    await queryRunner.query(
      `DELETE FROM "LawyerVerificationRequests" WHERE "type" = 'update'`,
    );
    await queryRunner.query(
      `DROP INDEX "UQ_LawyerVerificationRequests_one_open"`,
    );
    await queryRunner.query(`
      ALTER TABLE "LawyerVerificationRequests"
        DROP COLUMN "proposedChanges",
        DROP COLUMN "type"
    `);
    await queryRunner.query(
      `DROP TYPE "public"."lawyerverificationrequests_type_enum"`,
    );
    await this.replaceRequestStatusEnum(queryRunner, [
      'pending',
      'approved',
      'rejected',
    ]);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_LawyerVerificationRequests_one_pending" ON "LawyerVerificationRequests" ("lawyerProfileId") WHERE "status" = 'pending'`,
    );
  }

  private async replaceRequestStatusEnum(
    queryRunner: QueryRunner,
    values: string[],
  ): Promise<void> {
    const list = values.map((value) => `'${value}'`).join(', ');
    await queryRunner.query(
      `ALTER TABLE "LawyerVerificationRequests" ALTER COLUMN "status" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."lawyerverificationrequests_status_enum" RENAME TO "lawyerverificationrequests_status_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."lawyerverificationrequests_status_enum" AS ENUM(${list})`,
    );
    await queryRunner.query(
      `ALTER TABLE "LawyerVerificationRequests" ALTER COLUMN "status" TYPE "public"."lawyerverificationrequests_status_enum" USING "status"::text::"public"."lawyerverificationrequests_status_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "LawyerVerificationRequests" ALTER COLUMN "status" SET DEFAULT 'pending'`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."lawyerverificationrequests_status_enum_old"`,
    );
  }
}
