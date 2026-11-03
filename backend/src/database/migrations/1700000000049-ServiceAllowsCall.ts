import { MigrationInterface, QueryRunner } from 'typeorm';

// phase2-data-model.md §3.1: a service no longer dictates how it is
// delivered — the client picks when they book.
//
// Chat was never the lawyer's to withhold (every consultation has its room,
// §3.2), so the only real question a service answers is whether it may be
// held as a call. One boolean says that; the enum column goes.
// "Consultations"."channel" stays exactly as it was: it records what was
// actually hired, which the call rules and the money still read.
export class ServiceAllowsCall1700000000049 implements MigrationInterface {
  name = 'ServiceAllowsCall1700000000049';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "LawyerServices" ADD "allowsCall" boolean NOT NULL DEFAULT false`,
    );
    // A service that was sold as a call keeps offering one.
    await queryRunner.query(
      `UPDATE "LawyerServices" SET "allowsCall" = ("channel" = 'call')`,
    );
    await queryRunner.query(
      `ALTER TABLE "LawyerServices" DROP COLUMN "channel"`,
    );
    await queryRunner.query(`DROP TYPE "public"."lawyerservices_channel_enum"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."lawyerservices_channel_enum" AS ENUM('chat', 'call')`,
    );
    await queryRunner.query(
      `ALTER TABLE "LawyerServices" ADD "channel" "public"."lawyerservices_channel_enum"`,
    );
    await queryRunner.query(
      `UPDATE "LawyerServices" SET "channel" = CASE WHEN "allowsCall" THEN 'call'::"public"."lawyerservices_channel_enum" ELSE 'chat'::"public"."lawyerservices_channel_enum" END`,
    );
    await queryRunner.query(
      `ALTER TABLE "LawyerServices" ALTER COLUMN "channel" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "LawyerServices" DROP COLUMN "allowsCall"`,
    );
  }
}
