import { MigrationInterface, QueryRunner } from 'typeorm';

// Vị trí ảnh đại diện trong MinIO — cùng cơ chế với Document.objectKey,
// khác ở chỗ prefix "avatars/" được set bucket policy public-read (xem
// MinioService.onModuleInit) nên FE dùng thẳng URL, không cần endpoint
// presign riêng như document (ảnh đại diện không nhạy cảm như tài liệu
// pháp lý, không cần link tạm/hết hạn).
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
