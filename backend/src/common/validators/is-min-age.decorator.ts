import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { t } from 'src/i18n/messages';

@ValidatorConstraint({ name: 'isMinAge', async: false })
class IsMinAgeConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments): boolean {
    if (typeof value !== 'string') {
      return false;
    }

    const birthDate = new Date(value);
    if (Number.isNaN(birthDate.getTime())) {
      return false;
    }

    const [minYears] = args.constraints as [number];
    // Compares age by birth year, no need for day/month precision.
    const ageInYears = new Date().getFullYear() - birthDate.getFullYear();
    return ageInYears >= minYears;
  }

  defaultMessage(args: ValidationArguments): string {
    const [minYears] = args.constraints as [number];
    return t('validation.minAge', { years: minYears });
  }
}

/** Checks a minimum age based on the difference between birth year and the current year. */
export function IsMinAge(
  minYears: number,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isMinAge',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [minYears],
      validator: IsMinAgeConstraint,
    });
  };
}
