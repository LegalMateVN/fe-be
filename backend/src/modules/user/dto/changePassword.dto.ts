import { IsNotEmpty, MinLength } from 'class-validator';
import { IsStrongPassword } from 'src/common/validators/is-strong-password.decorator';
import { t } from 'src/i18n/messages';

export class ChangePasswordDto {
  @IsNotEmpty({ message: () => t('validation.currentPasswordRequired') })
  currentPassword: string;

  @IsNotEmpty({ message: () => t('validation.newPasswordRequired') })
  @MinLength(8, { message: () => t('validation.newPasswordMinLength') })
  @IsStrongPassword({
    message: () => t('validation.newPasswordStrength'),
  })
  newPassword: string;
}
