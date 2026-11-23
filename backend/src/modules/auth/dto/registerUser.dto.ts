import { ApiProperty } from '@nestjs/swagger';
import { Equals } from 'class-validator';
import { t } from 'src/i18n/messages';
import { CreateUserDto } from '../../user/dto/createUserRequest.dto';

// What the sign-up forms send (POST /auth/register, /auth/register-lawyer):
// the account, plus the agreement to the legal documents (src/modules/legal).
// The agreement is checked here too, not only by the form's checkbox:
// consent must be an explicit act (Luật Bảo vệ dữ liệu cá nhân 91/2025,
// Điều 9). An admin creating an account (POST /users) uses CreateUserDto.
export class RegisterUserDto extends CreateUserDto {
  @ApiProperty({
    description:
      'Must be true: the person agrees to the terms of use and the privacy policy (and, for a lawyer, the rules for lawyers)',
    example: true,
  })
  @Equals(true, { message: () => t('auth.termsRequired') })
  acceptTerms: boolean;
}
