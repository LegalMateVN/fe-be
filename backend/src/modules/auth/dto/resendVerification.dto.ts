import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty } from 'class-validator';
import { t } from 'src/i18n/messages';

export class ResendVerificationDto {
  @ApiProperty({
    description: 'Email of the account waiting to be confirmed',
    example: 'hung.nguyen@example.com',
  })
  @IsEmail({}, { message: () => t('validation.emailInvalidFormat') })
  @IsNotEmpty({ message: () => t('validation.emailRequired') })
  email: string;
}
