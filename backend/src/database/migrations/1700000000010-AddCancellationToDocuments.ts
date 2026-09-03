import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCancellationToDocuments1700000000010 implements MigrationInterface {
  name = 'AddCancellationToDocuments1700000000010';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."documents_ingestionstatus_enum" ADD VALUE 'cancelled'`,
    );
    await queryRunner.query(
      `ALTER TABLE "documents" ADD "cancelRequested" boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "documents" DROP COLUMN "cancelRequested"`,
    );
    // Postgres không hỗ trợ xóa 1 value khỏi enum trực tiếp — bỏ qua ở down,
    // giữ nguyên value 'cancelled' thừa trong type (không ảnh hưởng dữ liệu
    // cũ, chỉ cần không dùng tới nữa).
  }
}
