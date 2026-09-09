import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsNotEmpty,
  IsPhoneNumber,
  MinLength,
} from 'class-validator';
import { IsMinAge } from 'src/common/validators/is-min-age.decorator';
import { IsStrongPassword } from 'src/common/validators/is-strong-password.decorator';
import { t } from 'src/i18n/messages';

export class CreateUserDto {
  @ApiProperty({
    description: 'Full name of the user',
    example: 'Nguyen Duc Hung',
  })
  @IsNotEmpty({ message: () => t('validation.nameRequired') })
  @MinLength(4, { message: () => t('validation.nameMinLength') })
  name: string;

  @ApiProperty({
    description: 'Unique login email',
    example: 'hung.nguyen@example.com',
  })
  @IsEmail({}, { message: () => t('validation.emailInvalidFormat') })
  @IsNotEmpty({ message: () => t('validation.emailRequired') })
  email: string;

  @ApiProperty({
    description: 'Vietnamese phone number',
    example: '0912345678',
  })
  @IsPhoneNumber('VN', {
    message: () => t('validation.phoneInvalidVN'),
  })
  @IsNotEmpty({ message: () => t('validation.phoneRequired') })
  phone: string;

  @ApiProperty({
    description: 'Account password, stored as a bcrypt hash',
    example: 'StrongPassword123@',
  })
  @IsNotEmpty({ message: () => t('validation.passwordRequired') })
  @MinLength(8, { message: () => t('validation.passwordMinLength') })
  @IsStrongPassword({
    message: () => t('validation.passwordStrength'),
  })
  password: string;

  @ApiProperty({
    description: 'Birth date in ISO format',
    example: '2004-09-13',
  })
  @IsDateString({}, { message: () => t('validation.dobInvalid') })
  @IsNotEmpty({ message: () => t('validation.dobRequired') })
  @IsMinAge(14, { message: () => t('validation.minAge', { years: 14 }) })
  dateOfBirth: string;
}
