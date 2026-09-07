import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty } from 'class-validator';
import { t } from 'src/i18n/messages';

export class ForgotPasswordDto {
  @ApiProperty({
    description: 'Email của tài khoản cần đặt lại mật khẩu',
    example: 'hung.nguyen@example.com',
  })
  @IsEmail({}, { message: () => t('validation.emailInvalidFormat') })
  @IsNotEmpty({ message: () => t('validation.emailRequired') })
  email: string;
}
