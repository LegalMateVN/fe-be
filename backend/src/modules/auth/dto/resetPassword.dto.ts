import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';
import { IsStrongPassword } from 'src/common/validators/is-strong-password.decorator';

export class ResetPasswordDto {
  @ApiProperty({
    description: 'Token nhận được qua email đặt lại mật khẩu',
  })
  @IsString()
  @IsNotEmpty({ message: 'Token là bắt buộc' })
  token: string;

  @ApiProperty({
    description: 'Mật khẩu mới',
    example: 'StrongPassword123@',
  })
  @IsNotEmpty({ message: 'Mật khẩu mới là bắt buộc' })
  @MinLength(8, { message: 'Mật khẩu mới phải có ít nhất 8 ký tự' })
  @IsStrongPassword({
    message: 'Mật khẩu mới phải có chữ hoa, chữ thường, số và ký tự đặc biệt',
  })
  newPassword: string;
}
