import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';
import { IsStrongPassword } from 'src/common/validators/is-strong-password.decorator';
import { t } from 'src/i18n/messages';

export class ResetPasswordDto {
  @ApiProperty({
    description: 'Token nhận được qua email đặt lại mật khẩu',
  })
  @IsString()
  @IsNotEmpty({ message: () => t('validation.tokenRequired') })
  token: string;

  @ApiProperty({
    description: 'Mật khẩu mới',
    example: 'StrongPassword123@',
  })
  @IsNotEmpty({ message: () => t('validation.newPasswordRequired') })
  @MinLength(8, { message: () => t('validation.newPasswordMinLength') })
  @IsStrongPassword({
    message: () => t('validation.newPasswordStrength'),
  })
  newPassword: string;
}
