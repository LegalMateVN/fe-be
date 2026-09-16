import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { t } from 'src/i18n/messages';

const LOWERCASE = /[a-z]/;
const UPPERCASE = /[A-Z]/;
const DIGIT = /\d/;
const SPECIAL_CHAR = /[^A-Za-z0-9]/;

@ValidatorConstraint({ name: 'isStrongPassword', async: false })
class IsStrongPasswordConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return (
      typeof value === 'string' &&
      LOWERCASE.test(value) &&
      UPPERCASE.test(value) &&
      DIGIT.test(value) &&
      SPECIAL_CHAR.test(value)
    );
  }

  defaultMessage(): string {
    return t('validation.passwordStrength');
  }
}

/** Requires the password to contain at least 1 lowercase letter, 1 uppercase letter, 1 digit, and 1 special character. */
export function IsStrongPassword(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isStrongPassword',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: IsStrongPasswordConstraint,
    });
  };
}
