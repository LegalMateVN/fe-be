import { MigrationInterface, QueryRunner } from 'typeorm';

// Đổi email tài khoản admin mặc định (seed ở SeedDefaultAdminUser1700000000017)
// từ "admin" sang "admin@gmail.com" — "admin" không phải định dạng email hợp
// lệ nên bị chặn ngay ở validate định dạng phía FE (trang login), khiến tài
// khoản admin khởi tạo sẵn không đăng nhập được qua giao diện thật, chỉ gọi
// thẳng API mới vào được (phát hiện lúc deploy lần đầu lên server thật).
// Không đổi mật khẩu — vẫn "admin", đổi ngay sau lần đăng nhập đầu tiên ở môi
// trường production như comment ở migration 017 đã ghi.
//
// Điều kiện NOT EXISTS tránh vi phạm ràng buộc unique nếu ai đó đã tự đăng ký
// đúng email "admin@gmail.com" trước khi migration này chạy — trường hợp đó
// bỏ qua, không đổi (giữ đúng tinh thần "không đụng admin thật đã tự đăng ký"
// của migration 017).
export class FixDefaultAdminEmail1700000000023 implements MigrationInterface {
  name = 'FixDefaultAdminEmail1700000000023';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "Users" SET "email" = 'admin@gmail.com'
      WHERE "email" = 'admin'
        AND NOT EXISTS (SELECT 1 FROM "Users" WHERE "email" = 'admin@gmail.com')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "Users" SET "email" = 'admin' WHERE "email" = 'admin@gmail.com'
    `);
  }
}
