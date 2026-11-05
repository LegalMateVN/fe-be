import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional } from 'class-validator';
import { Role } from 'src/global/globalEnum';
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

  @ApiPropertyOptional({
    enum: Role,
    description:
      'The sign-in page in use; an account of another role is refused (403) with its role in data.accountRole. Leave out to skip the check',
  })
  @IsOptional()
  @IsEnum(Role)
  portal?: Role;
}
