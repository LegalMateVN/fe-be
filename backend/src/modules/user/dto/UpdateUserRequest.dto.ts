import {
  IsBoolean,
  IsDateString,
  IsOptional,
  IsPhoneNumber,
  MinLength,
} from 'class-validator';
import { IsMinAge } from 'src/common/validators/is-min-age.decorator';
import { t } from 'src/i18n/messages';

export class UpdateUserDto {
  @IsOptional()
  @MinLength(4, { message: () => t('validation.nameMinLength') })
  name?: string;

  @IsOptional()
  @IsPhoneNumber('VN', {
    message: () => t('validation.phoneInvalidVN'),
  })
  phone?: string;

  @IsOptional()
  @IsDateString({}, { message: () => t('validation.dobInvalid') })
  @IsMinAge(14, { message: () => t('validation.minAge', { years: 14 }) })
  dateOfBirth?: string;

  @IsOptional()
  @IsBoolean({ message: () => t('validation.isActiveBoolean') })
  isActive?: boolean;
}
