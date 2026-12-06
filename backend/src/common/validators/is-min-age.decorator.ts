import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { t } from 'src/i18n/messages';

// The platform's day is Vietnam's (UTC+7): someone registering just after
// midnight on their birthday is already that age.
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Full years between a date of birth and today, counted to the day: the
 * birthday has to have come this year. The date of birth is read as the
 * calendar date it names ("2012-12-07" is 7 December 2012 wherever the
 * server runs).
 */
export function ageInFullYears(
  birthDate: Date,
  now: Date = new Date(),
): number {
  const today = new Date(now.getTime() + VIETNAM_OFFSET_MS);
  const birthdayPassed =
    today.getUTCMonth() > birthDate.getUTCMonth() ||
    (today.getUTCMonth() === birthDate.getUTCMonth() &&
      today.getUTCDate() >= birthDate.getUTCDate());
  return (
    today.getUTCFullYear() -
    birthDate.getUTCFullYear() -
    (birthdayPassed ? 0 : 1)
  );
}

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
    return ageInFullYears(birthDate) >= minYears;
  }

  defaultMessage(args: ValidationArguments): string {
    const [minYears] = args.constraints as [number];
    return t('validation.minAge', { years: minYears });
  }
}

/** Checks that the person is at least minYears old today, counted to the day. */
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
