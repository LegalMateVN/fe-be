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
    // So tuổi theo năm sinh, không cần chính xác đến ngày/tháng.
    const ageInYears = new Date().getFullYear() - birthDate.getFullYear();
    return ageInYears >= minYears;
  }

  defaultMessage(args: ValidationArguments): string {
    const [minYears] = args.constraints as [number];
    return t('validation.minAge', { years: minYears });
  }
}

/** Kiểm tra tuổi tối thiểu dựa trên chênh lệch năm sinh so với năm hiện tại. */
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
