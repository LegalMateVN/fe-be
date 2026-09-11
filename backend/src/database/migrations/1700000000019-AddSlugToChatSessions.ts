import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSlugToChatSessions1700000000019 implements MigrationInterface {
  name = 'AddSlugToChatSessions1700000000019';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" ADD "slug" uuid NOT NULL DEFAULT gen_random_uuid()`,
    );
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" ADD CONSTRAINT "UQ_ChatSessions_slug" UNIQUE ("slug")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ChatSessions" DROP CONSTRAINT "UQ_ChatSessions_slug"`,
    );
    await queryRunner.query(`ALTER TABLE "ChatSessions" DROP COLUMN "slug"`);
  }
}
