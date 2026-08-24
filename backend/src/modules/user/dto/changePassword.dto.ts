import { IsNotEmpty, MinLength } from 'class-validator';
import { IsStrongPassword } from 'src/common/validators/is-strong-password.decorator';

export class ChangePasswordDto {
  @IsNotEmpty({ message: 'Mật khẩu hiện tại là bắt buộc' })
  currentPassword: string;

  @IsNotEmpty({ message: 'Mật khẩu mới là bắt buộc' })
  @MinLength(8, { message: 'Mật khẩu mới phải có ít nhất 8 ký tự' })
  @IsStrongPassword({
    message: 'Mật khẩu mới phải có chữ hoa, chữ thường, số và ký tự đặc biệt',
  })
  newPassword: string;
}
