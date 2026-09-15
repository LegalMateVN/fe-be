import { MigrationInterface, QueryRunner } from 'typeorm';

// Avatar image location in MinIO — same mechanism as Document.objectKey,
// except the "avatars/" prefix has a public-read bucket policy set (see
// MinioService.onModuleInit), so the FE uses the URL directly, without
// needing a separate presign endpoint like documents (an avatar isn't
// sensitive like a legal document, it doesn't need a temporary/expiring
// link).
export class AddAvatarObjectKeyToUsers1700000000018 implements MigrationInterface {
  name = 'AddAvatarObjectKeyToUsers1700000000018';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "Users" ADD "avatarObjectKey" character varying`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "Users" DROP COLUMN "avatarObjectKey"`,
    );
  }
}
