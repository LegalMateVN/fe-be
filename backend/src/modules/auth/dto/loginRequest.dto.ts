import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty } from 'class-validator';
import { t } from 'src/i18n/messages';

export class LoginRequestDto {
  @ApiProperty({
    description: 'Registered email address',
    example: 'hung.nguyen@example.com',
  })
  @IsNotEmpty({ message: () => t('validation.emailRequired') })
  email: string;

  @ApiProperty({
    description: 'Account password',
    example: 'Password123@',
  })
  @IsNotEmpty({ message: () => t('validation.passwordRequired') })
  password: string;
}
