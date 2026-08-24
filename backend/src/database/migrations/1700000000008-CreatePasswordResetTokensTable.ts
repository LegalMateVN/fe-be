import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePasswordResetTokensTable1700000000008
  implements MigrationInterface
{
  name = 'CreatePasswordResetTokensTable1700000000008';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "PasswordResetTokens" (
        "id" SERIAL NOT NULL,
        "userId" integer NOT NULL,
        "tokenHash" character varying NOT NULL,
        "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL,
        "usedAt" TIMESTAMP WITH TIME ZONE,
        "created_At" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_PasswordResetTokens_tokenHash" UNIQUE ("tokenHash"),
        CONSTRAINT "PK_PasswordResetTokens" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      ALTER TABLE "PasswordResetTokens"
      ADD CONSTRAINT "FK_PasswordResetTokens_userId" FOREIGN KEY ("userId")
      REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "PasswordResetTokens" DROP CONSTRAINT "FK_PasswordResetTokens_userId"`,
    );
    await queryRunner.query(`DROP TABLE "PasswordResetTokens"`);
  }
}
