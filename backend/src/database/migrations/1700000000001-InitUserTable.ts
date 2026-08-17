import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitUserTable1700000000001 implements MigrationInterface {
  name = 'InitUserTable1700000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "Users" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "email" character varying NOT NULL, "phone" character varying NOT NULL, "password" character varying NOT NULL, "dateOfBirth" date NOT NULL, "isActive" boolean NOT NULL DEFAULT true, "created_At" TIMESTAMP NOT NULL DEFAULT now(), "updated_At" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_Users_email" UNIQUE ("email"), CONSTRAINT "PK_Users_id" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "Users"`);
  }
}
