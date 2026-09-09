import * as bcrypt from 'bcrypt';
import { MigrationInterface, QueryRunner } from 'typeorm';

// Tài khoản admin mặc định (email "admin" / mật khẩu "admin") để môi trường
// mới (xoá db tạo lại, deploy lần đầu...) luôn có sẵn 1 lối vào admin portal
// mà không cần thao tác tay trên DB. CHỈ tạo khi chưa có user nào dùng đúng
// email "admin" — không đụng tới admin thật đã tự đăng ký (vd tài khoản
// admin hiện tại của dev dùng email cá nhân, không phải "admin"). Đổi ngay
// mật khẩu này sau lần đăng nhập đầu tiên ở môi trường production — đây chỉ
// là lối vào khởi tạo, không phải tài khoản dùng lâu dài.
export class SeedDefaultAdminUser1700000000017 implements MigrationInterface {
  name = 'SeedDefaultAdminUser1700000000017';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const hashedPassword = await bcrypt.hash('admin', 10);

    await queryRunner.query(
      `
      INSERT INTO "Users" ("name", "email", "phone", "password", "dateOfBirth", "role")
      SELECT 'Admin', 'admin', '0000000000', $1, '2000-01-01', 'admin'
      WHERE NOT EXISTS (SELECT 1 FROM "Users" WHERE "email" = 'admin')
      `,
      [hashedPassword],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "Users" WHERE "email" = 'admin'`);
  }
}
